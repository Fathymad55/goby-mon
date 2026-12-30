#!/usr/bin/env node
/* tools/fetch-asr-model.mjs — يجيب موديل التفريغ المصري ويجهّزه جوه الشجرة.
   ليه سكربت مش ملف في git: الموديل ٣٠٣ ميجا، وجيت هَب بيرفض أي ملف فوق ١٠٠ ميجا،
   والريبو هيبقى تقيل على كل clone. فالبناء هو اللي بيجيبه.

   الاستخدام:
     node tools/fetch-asr-model.mjs                    # تنزيل + تجهيز كامل
     node tools/fetch-asr-model.mjs --force            # يعيد التجهيز من الأول
     node tools/fetch-asr-model.mjs --local <model.onnx> --local-vocab <vocab.json> [--out <dir>]
                                                       # من ملفات عندك، من غير نت

   اللي بيعمله:
   1) بينزّل onnx/model_int8.onnx و vocab.json من agharib/egyptian-arabic-wav2vec2-xlsr-53-onnx
   2) بيغيّر اسم مدخل الموديل من "audio" لـ"input_values" (ده اللي transformers.js بيبعته)
   3) بيكتب config.json (vocab_size 43 · 24 طبقة · hidden 1024)
   4) بيكتب vocab.json بمفاتيح <pad>/<unk> (الموديل بيسميهم [PAD]/[UNK]، وكود التطبيق بيدوّر على <pad>)

   التعديل (٢) محتاج python3 + onnx:  pip install onnx
   ------------------------------------------------------------------ */
import fs from 'fs';
import path from 'path';
import {execFileSync} from 'child_process';

const REPO = 'agharib/egyptian-arabic-wav2vec2-xlsr-53-onnx';
const BASE = `https://huggingface.co/${REPO}/resolve/main`;
const APP = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(opt('--out', path.join(APP, 'vendor', 'asr', 'ar-eg-w2v2')));
const FORCE = argv.includes('--force');
const LOCAL = opt('--local', null);
const LOCAL_VOCAB = opt('--local-vocab', null);

function log(m) { process.stdout.write('[asr-model] ' + m + '\n'); }
async function download(url, dest) {
  log('بنزّل ' + url);
  const r = await fetch(url);
  if (!r.ok) throw new Error('فشل التنزيل (' + r.status + '): ' + url);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  log('  ' + dest + ' — ' + buf.length + ' بايت');
  return buf;
}
function configJson(vocabSize) {
  return {
    architectures: ['Wav2Vec2ForCTC'], model_type: 'wav2vec2',
    hidden_size: 1024, num_hidden_layers: 24, num_attention_heads: 16, intermediate_size: 4096,
    conv_dim: [512, 512, 512, 512, 512, 512, 512], conv_stride: [5, 2, 2, 2, 2, 2, 2],
    conv_kernel: [10, 3, 3, 3, 3, 2, 2], feat_extract_norm: 'group', feat_extract_activation: 'gelu',
    do_stable_layer_norm: false, hidden_act: 'gelu', layer_norm_eps: 1e-5,
    vocab_size: vocabSize, pad_token_id: 40, ctc_loss_reduction: 'sum', final_dropout: 0.0,
    apply_spec_augment: false, mask_time_prob: 0.0, mask_feature_prob: 0.0,
    num_conv_pos_embeddings: 128, num_conv_pos_embedding_groups: 16,
    activation_dropout: 0.0, attention_dropout: 0.0, hidden_dropout: 0.0, feat_proj_dropout: 0.0
  };
}
function fixVocab(v) {
  const out = {};
  for (const k of Object.keys(v)) {
    const k2 = k === '[PAD]' ? '<pad>' : (k === '[UNK]' ? '<unk>' : k);
    out[k2] = v[k];
  }
  if (out['<pad>'] === undefined || out['<unk>'] === undefined) throw new Error('vocab مش فيه [PAD]/[UNK]');
  return out;
}

const main = async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const onnxOut = path.join(OUT, 'onnx', 'model_quantized.onnx');
  const vocabOut = path.join(OUT, 'vocab.json');
  if (!FORCE && fs.existsSync(onnxOut) && fs.existsSync(vocabOut)) {
    log('الملفات موجودة (' + onnxOut + ') — استخدم --force لإعادة التجهيز');
    return;
  }
  /* ١) المصدر */
  let srcOnnx, srcVocab;
  if (LOCAL) {
    srcOnnx = path.resolve(LOCAL);
    srcVocab = LOCAL_VOCAB ? path.resolve(LOCAL_VOCAB) : null;
    log('من ملف محلي: ' + srcOnnx);
    if (!fs.existsSync(srcOnnx)) throw new Error('مش لاقي ' + srcOnnx);
  } else {
    const tmp = path.join(OUT, '.download');
    await download(BASE + '/onnx/model_int8.onnx', path.join(tmp, 'model_int8.onnx'));
    await download(BASE + '/vocab.json', path.join(tmp, 'vocab.json'));
    srcOnnx = path.join(tmp, 'model_int8.onnx');
    srcVocab = path.join(tmp, 'vocab.json');
  }
  /* ٢) vocab بمفاتيح التطبيق */
  const rawVocab = JSON.parse(fs.readFileSync(srcVocab, 'utf8'));
  const vocab = fixVocab(rawVocab);
  fs.writeFileSync(vocabOut, JSON.stringify(vocab, null, 1));
  log('vocab.json — ' + Object.keys(vocab).length + ' مفتاح (فيه <pad> و<unk>)');
  /* ٣) config */
  const cfgPath = path.join(OUT, 'config.json');
  if (!fs.existsSync(cfgPath) || FORCE) {
    fs.writeFileSync(cfgPath, JSON.stringify(configJson(43), null, 1));
    log('config.json — vocab_size 43');
  }
  /* ٤) إعادة تسمية المدخل */
  fs.mkdirSync(path.dirname(onnxOut), { recursive: true });
  try {
    execFileSync('python3', ['-c', `
import sys, onnx
src, dst = sys.argv[1], sys.argv[2]
m = onnx.load(src)
g = m.graph
names = [i.name for i in g.input]
if 'input_values' in names:
    print('already input_values'); m2 = m
else:
    assert names == ['audio'], names
    g.input[0].name = 'input_values'
    for n in g.node:
        for i, nm in enumerate(n.input):
            if nm == 'audio': n.input[i] = 'input_values'
    m2 = m
onnx.save(m2, dst)
print('input renamed ->', dst)
`, srcOnnx, onnxOut], { stdio: 'inherit' });
  } catch (e) {
    throw new Error('إعادة تسمية المدخل فشلت — لازم python3 + onnx (pip install onnx). ' + String(e.message || e));
  }
  /* ٥) ملفات المعالج (نفس إعدادات wav2vec2: 16k · do_normalize) */
  const pp = path.join(OUT, 'preprocessor_config.json');
  if (!fs.existsSync(pp)) {
    fs.writeFileSync(pp, JSON.stringify({ do_normalize: true, feature_extractor_type: 'Wav2Vec2FeatureExtractor', feature_size: 1, padding_side: 'right', padding_value: 0.0, return_attention_mask: true, sampling_rate: 16000 }, null, 1));
    log('preprocessor_config.json — 16k · do_normalize');
  }
  const tok = path.join(APP, 'vendor', 'asr', 'ar-w2v2');
  for (const f of ['tokenizer.json', 'tokenizer_config.json', 'added_tokens.json', 'special_tokens_map.json']) {
    const a = path.join(tok, f), b = path.join(OUT, f);
    if (fs.existsSync(a) && !fs.existsSync(b)) { fs.copyFileSync(a, b); log('نسخت ' + f + ' من الموديل العربي'); }
  }
  const st = fs.statSync(onnxOut);
  log('خلص — ' + onnxOut + ' — ' + st.size + ' بايت');
};
main().catch((e) => { console.error('[asr-model] فشل: ' + String((e && e.message) || e)); process.exit(1); });
