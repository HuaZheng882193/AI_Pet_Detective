import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Database, CheckCircle, ArrowRight, Play, RefreshCw, Image as ImageIcon, Sparkles, Upload, RotateCcw, Settings, Zap } from 'lucide-react';

const SILICONFLOW_API_KEY = process.env.SILICONFLOW_API_KEY;
const SILICONFLOW_API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const VLM_MODEL = 'Qwen/Qwen3-VL-32B-Instruct';

const DEMO_IMAGES = [
  { id: 'black-dog', label: '黑狗', url: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=400&q=80' },
  { id: 'sphynx-cat', label: '无毛猫', url: 'https://images.unsplash.com/photo-1513245543132-31f507417b26?auto=format&fit=crop&w=400&q=80' },
  { id: 'white-dog', label: '白毛狗', url: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80' },
  { id: 'orange-cat', label: '橘猫', url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=400&q=80' },
];

const TRAINING_IMAGES = [
  'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507146426996-ef05306b995a?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1574158622682-e40e69881006?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1534361960057-19889db9621e?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1495360010541-f48722b34f7d?auto=format&fit=crop&w=200&q=80',
];

const ROOKIE_PROMPT = "你现在扮演一个'没见过世面'的初级人工智能。你的训练数据非常糟糕：你只见过白色的、毛茸茸的狗，以及普通的橘猫。如果用户给你看一张黑狗、无毛猫、或者其他品种的猫狗，你必须表现得很困惑，并且给出错误的、搞笑的猜测（比如把黑狗猜成黑熊或者煤炭，把无毛猫猜成外星生物）。如果给你看白色的狗或橘猫，你可以猜对，但要强调是因为它符合你仅有的记忆。请用可爱、俏皮、略带困惑的语气回答，适合初一（7年级）学生看。回答要简短（50字以内）。";

const PRO_PROMPT = "你现在扮演一个'见多识广'的高级人工智能。你已经学习了海量的、包含各种品种、颜色、背景的猫狗照片。请准确识别图片中是猫还是狗，并指出1-2个帮助你做出判断的特征（例如耳朵形状、吻部、毛发等）。请用自信、专业但又可爱俏皮的语气回答，适合初一（7年级）学生看。回答要简短（50字以内）。";

function getBase64FromUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (url.startsWith('data:')) {
      resolve(url);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = (e) => {
      console.error("Image load error", e);
      reject(new Error("Failed to load image for analysis."));
    };
    img.src = url;
  });
}

type Step = 'intro' | 'rookie-test' | 'training' | 'pro-test';

export default function App() {
  const [currentStep, setCurrentStep] = useState<Step>('intro');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [rookieResult, setRookieResult] = useState<string | null>(null);
  const [proResult, setProResult] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [clickedImages, setClickedImages] = useState<number[]>([]);
  const [trainingProgress, setTrainingProgress] = useState(0);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSelectedImage(event.target?.result as string);
        setRookieResult(null);
        setProResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async (mode: 'rookie' | 'pro', directImageUrl?: string) => {
    const targetImage = directImageUrl || selectedImage;
    if (!targetImage) return;
    setIsAnalyzing(true);
    if (directImageUrl) {
      setSelectedImage(directImageUrl);
      if (mode === 'rookie') setRookieResult(null);
      else setProResult(null);
    }
    try {
      const base64 = await getBase64FromUrl(targetImage);
      const prompt = mode === 'rookie' ? ROOKIE_PROMPT : PRO_PROMPT;

      const response = await fetch(SILICONFLOW_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SILICONFLOW_API_KEY}`,
        },
        body: JSON.stringify({
          model: VLM_MODEL,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'image_url',
                  image_url: { url: base64 },
                },
                {
                  type: 'text',
                  text: prompt,
                },
              ],
            },
          ],
          max_tokens: 200,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`API 请求失败: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || '';

      if (mode === 'rookie') {
        setRookieResult(text || 'RookieBot 晕倒了...');
      } else {
        setProResult(text || 'ProBot 晕倒了...');
      }
    } catch (error) {
      console.error(error);
      const errorMsg = "哎呀，AI 睡着了或者网络有点问题，请再试一次！";
      if (mode === 'rookie') setRookieResult(errorMsg);
      else setProResult(errorMsg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTrainingClick = (idx: number) => {
    if (!clickedImages.includes(idx)) {
      const newClicked = [...clickedImages, idx];
      setClickedImages(newClicked);
      setTrainingProgress(Math.round((newClicked.length / TRAINING_IMAGES.length) * 100));
    }
  };

  const handleAutoTrain = () => {
    setClickedImages(TRAINING_IMAGES.map((_, i) => i));
    setTrainingProgress(100);
  };

  const resetApp = () => {
    setCurrentStep('intro');
    setSelectedImage(null);
    setRookieResult(null);
    setProResult(null);
    setClickedImages([]);
    setTrainingProgress(0);
  };

  return (
    <div className="min-h-screen bg-amber-50 text-slate-800 font-sans selection:bg-orange-200 overflow-x-hidden pb-20">
      <header className="bg-white/50 backdrop-blur-md border-b border-orange-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={resetApp}>
            <span className="text-3xl">🐾</span>
            <span className="font-black text-xl tracking-tight text-orange-600">AI 宠物侦探局</span>
          </div>
          <div className="flex gap-2">
            {['intro', 'rookie-test', 'training', 'pro-test'].map((step, i) => (
              <div
                key={step}
                className={`w-3 h-3 rounded-full transition-colors ${['intro', 'rookie-test', 'training', 'pro-test'].indexOf(currentStep) >= i
                  ? 'bg-orange-500'
                  : 'bg-orange-200'
                  }`}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-12">
        <AnimatePresence mode="wait">

          {currentStep === 'intro' && (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center text-center space-y-8 py-20"
            >
              <motion.div
                animate={{ y: [0, -20, 0] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                className="text-9xl drop-shadow-xl"
              >
                🕵️‍♀️🐾
              </motion.div>
              <h1 className="text-5xl md:text-6xl font-black text-orange-600 drop-shadow-sm tracking-tight">
                AI 宠物侦探局
              </h1>
              <p className="text-xl md:text-2xl text-orange-800 max-w-2xl font-medium leading-relaxed">
                欢迎来到人工智能实验室！今天我们将通过识别猫咪和狗狗，来探索<span className="bg-orange-200 px-2 py-1 rounded-md text-orange-900 font-bold mx-1">数据</span>在 AI 中的神奇魔力！
              </p>
              <button
                onClick={() => setCurrentStep('rookie-test')}
                className="mt-8 bg-orange-500 hover:bg-orange-600 text-white text-2xl font-bold py-5 px-12 rounded-full shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center gap-3"
              >
                <Play fill="currentColor" className="w-8 h-8" /> 开始体验
              </button>
            </motion.div>
          )}

          {currentStep === 'rookie-test' && (
            <motion.div
              key="rookie-test"
              initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}
              className="max-w-5xl mx-auto"
            >
              <div className="text-center mb-12">
                <h2 className="text-4xl font-black text-orange-600 mb-4 flex items-center justify-center gap-3">
                  <Bot className="w-12 h-12" /> 第一关：初级 AI 测试
                </h2>
                <p className="text-xl text-orange-800 font-medium">
                  这是刚诞生的 RookieBot，它的“大脑”里数据很少。选一张照片考考它吧！
                </p>
              </div>

              <div className="grid lg:grid-cols-2 gap-8">
                <div className="bg-white p-8 rounded-[2rem] shadow-xl shadow-orange-100 border-4 border-orange-50">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-2xl font-bold text-slate-700 flex items-center gap-2">
                      <span className="bg-orange-100 text-orange-600 w-8 h-8 rounded-full flex items-center justify-center text-lg">1</span>
                      选择一张测试照片
                    </h3>
                    <button
                      onClick={() => handleAnalyze('rookie', DEMO_IMAGES[0].url)}
                      className="text-sm bg-orange-100 hover:bg-orange-200 text-orange-700 font-bold py-1.5 px-3 rounded-lg flex items-center gap-1 transition-colors"
                    >
                      <Zap className="w-4 h-4" /> 一键演示(黑狗)
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    {DEMO_IMAGES.map(img => (
                      <button
                        key={img.id}
                        onClick={() => { setSelectedImage(img.url); setRookieResult(null); }}
                        className={`relative rounded-2xl overflow-hidden border-4 transition-all ${selectedImage === img.url ? 'border-orange-500 scale-[1.02] shadow-lg' : 'border-transparent hover:border-orange-200'}`}
                      >
                        <img src={img.url} alt={img.label} className="w-full h-36 object-cover" crossOrigin="anonymous" />
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent text-white text-sm py-2 pt-6 font-medium">
                          {img.label}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" id="upload-image" />
                    <label htmlFor="upload-image" className="flex items-center justify-center gap-2 w-full py-4 border-2 border-dashed border-orange-300 rounded-2xl text-orange-600 hover:bg-orange-50 cursor-pointer font-bold transition-colors text-lg">
                      <Upload className="w-6 h-6" /> 或者上传你自己的照片
                    </label>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-[2rem] shadow-xl shadow-orange-100 border-4 border-orange-50 flex flex-col">
                  <h3 className="text-2xl font-bold mb-6 text-slate-700 flex items-center gap-2">
                    <span className="bg-orange-100 text-orange-600 w-8 h-8 rounded-full flex items-center justify-center text-lg">2</span>
                    RookieBot 的回答
                  </h3>

                  {!selectedImage ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                      <ImageIcon className="w-16 h-16 opacity-20" />
                      <p className="font-medium text-lg">请先在左侧选择一张照片</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col">
                      <div className="flex justify-center mb-8">
                        <img src={selectedImage} alt="Selected" className="h-56 w-full max-w-sm rounded-2xl object-cover shadow-md" crossOrigin="anonymous" />
                      </div>

                      {!rookieResult ? (
                        <button
                          onClick={() => handleAnalyze('rookie')}
                          disabled={isAnalyzing}
                          className="w-full bg-teal-500 hover:bg-teal-600 text-white font-bold text-xl py-5 rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:hover:translate-y-0"
                        >
                          {isAnalyzing ? <RefreshCw className="animate-spin w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                          {isAnalyzing ? '正在绞尽脑汁思考...' : '让 RookieBot 识别'}
                        </button>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 20, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className="bg-orange-50 p-6 rounded-2xl border-2 border-orange-200 relative shadow-inner"
                        >
                          <div className="absolute -top-6 -left-4 bg-white rounded-full p-2 shadow-md border-2 border-orange-200">
                            <Bot className="w-10 h-10 text-orange-500" />
                          </div>
                          <p className="text-xl text-slate-700 font-medium leading-relaxed pl-6">
                            {rookieResult}
                          </p>
                        </motion.div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {rookieResult && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  className="mt-12 text-center"
                >
                  <button
                    onClick={() => setCurrentStep('training')}
                    className="bg-orange-500 hover:bg-orange-600 text-white text-2xl font-bold py-5 px-10 rounded-full shadow-xl hover:shadow-2xl transition-all flex items-center gap-3 mx-auto animate-bounce"
                  >
                    发现问题了吗？去喂养数据！ <ArrowRight className="w-8 h-8" />
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}

          {currentStep === 'training' && (
            <motion.div
              key="training"
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }}
              className="max-w-4xl mx-auto text-center"
            >
              <h2 className="text-4xl font-black text-teal-600 mb-4 flex items-center justify-center gap-3">
                <Database className="w-12 h-12" /> 第二关：数据喂养实验室
              </h2>
              <p className="text-xl text-teal-800 mb-10 font-medium">
                RookieBot 认错啦！因为它的“大脑”里只有很少的数据。点击下方各种各样的猫狗照片，把它们加入训练数据库吧！
              </p>

              <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border-4 border-teal-100 mb-10">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <span className="text-2xl font-bold text-slate-700">训练进度</span>
                    {trainingProgress < 100 && (
                      <button
                        onClick={handleAutoTrain}
                        className="text-sm bg-teal-100 hover:bg-teal-200 text-teal-700 font-bold py-1.5 px-3 rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <Zap className="w-4 h-4" /> 一键完成训练
                      </button>
                    )}
                  </div>
                  <span className="text-3xl font-black text-teal-600">{trainingProgress}%</span>
                </div>
                <div className="w-full bg-slate-100 h-8 rounded-full overflow-hidden shadow-inner mb-10">
                  <motion.div
                    className="bg-teal-500 h-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${trainingProgress}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {TRAINING_IMAGES.map((url, idx) => {
                    const isClicked = clickedImages.includes(idx);
                    return (
                      <motion.button
                        key={idx}
                        whileHover={!isClicked ? { scale: 1.05, rotate: Math.random() * 4 - 2 } : {}}
                        whileTap={!isClicked ? { scale: 0.95 } : {}}
                        onClick={() => handleTrainingClick(idx)}
                        disabled={isClicked}
                        className={`relative rounded-2xl overflow-hidden aspect-square border-4 ${isClicked ? 'border-teal-500 opacity-60' : 'border-transparent hover:border-teal-300 shadow-lg cursor-pointer'}`}
                      >
                        <img src={url} alt="Training data" className="w-full h-full object-cover" crossOrigin="anonymous" />
                        {isClicked && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                            className="absolute inset-0 flex items-center justify-center bg-teal-500/30 backdrop-blur-sm"
                          >
                            <CheckCircle className="w-16 h-16 text-teal-500 bg-white rounded-full shadow-lg" />
                          </motion.div>
                        )}
                      </motion.button>
                    )
                  })}
                </div>
              </div>

              {trainingProgress === 100 && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                  <button
                    onClick={() => setCurrentStep('pro-test')}
                    className="bg-teal-500 hover:bg-teal-600 text-white text-2xl font-bold py-5 px-12 rounded-full shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center gap-3 mx-auto"
                  >
                    训练完成！测试高级 AI <ArrowRight className="w-8 h-8" />
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}

          {currentStep === 'pro-test' && (
            <motion.div
              key="pro-test"
              initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}
              className="max-w-5xl mx-auto"
            >
              <div className="text-center mb-12">
                <h2 className="text-4xl font-black text-indigo-600 mb-4 flex items-center justify-center gap-3">
                  <Bot className="w-12 h-12" /> 第三关：高级 AI 测试
                </h2>
                <p className="text-xl text-indigo-800 font-medium">
                  吸收了丰富的数据后，ProBot 变聪明了吗？用刚才的照片再试一次！
                </p>
              </div>

              <div className="grid lg:grid-cols-2 gap-8">
                <div className="bg-white p-8 rounded-[2rem] shadow-xl shadow-indigo-100 border-4 border-indigo-50">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-2xl font-bold text-slate-700 flex items-center gap-2">
                      <span className="bg-indigo-100 text-indigo-600 w-8 h-8 rounded-full flex items-center justify-center text-lg">1</span>
                      选择一张测试照片
                    </h3>
                    <button
                      onClick={() => handleAnalyze('pro', DEMO_IMAGES[0].url)}
                      className="text-sm bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold py-1.5 px-3 rounded-lg flex items-center gap-1 transition-colors"
                    >
                      <Zap className="w-4 h-4" /> 一键演示(黑狗)
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    {DEMO_IMAGES.map(img => (
                      <button
                        key={img.id}
                        onClick={() => { setSelectedImage(img.url); setProResult(null); }}
                        className={`relative rounded-2xl overflow-hidden border-4 transition-all ${selectedImage === img.url ? 'border-indigo-500 scale-[1.02] shadow-lg' : 'border-transparent hover:border-indigo-200'}`}
                      >
                        <img src={img.url} alt={img.label} className="w-full h-36 object-cover" crossOrigin="anonymous" />
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent text-white text-sm py-2 pt-6 font-medium">
                          {img.label}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" id="upload-image-pro" />
                    <label htmlFor="upload-image-pro" className="flex items-center justify-center gap-2 w-full py-4 border-2 border-dashed border-indigo-300 rounded-2xl text-indigo-600 hover:bg-indigo-50 cursor-pointer font-bold transition-colors text-lg">
                      <Upload className="w-6 h-6" /> 或者上传你自己的照片
                    </label>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-[2rem] shadow-xl shadow-indigo-100 border-4 border-indigo-50 flex flex-col">
                  <h3 className="text-2xl font-bold mb-6 text-slate-700 flex items-center gap-2">
                    <span className="bg-indigo-100 text-indigo-600 w-8 h-8 rounded-full flex items-center justify-center text-lg">2</span>
                    ProBot 的回答
                  </h3>

                  {!selectedImage ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                      <ImageIcon className="w-16 h-16 opacity-20" />
                      <p className="font-medium text-lg">请先在左侧选择一张照片</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col">
                      <div className="flex justify-center mb-8">
                        <img src={selectedImage} alt="Selected" className="h-56 w-full max-w-sm rounded-2xl object-cover shadow-md" crossOrigin="anonymous" />
                      </div>

                      {!proResult ? (
                        <button
                          onClick={() => handleAnalyze('pro')}
                          disabled={isAnalyzing}
                          className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xl py-5 rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:hover:translate-y-0"
                        >
                          {isAnalyzing ? <RefreshCw className="animate-spin w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                          {isAnalyzing ? '正在进行高级分析...' : '让 ProBot 识别'}
                        </button>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 20, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className="bg-indigo-50 p-6 rounded-2xl border-2 border-indigo-200 relative shadow-inner"
                        >
                          <div className="absolute -top-6 -left-4 bg-white rounded-full p-2 shadow-md border-2 border-indigo-200">
                            <Bot className="w-10 h-10 text-indigo-500" />
                          </div>
                          <p className="text-xl text-slate-700 font-medium leading-relaxed pl-6">
                            {proResult}
                          </p>
                        </motion.div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {proResult && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  className="mt-12 text-center"
                >
                  <button
                    onClick={resetApp}
                    className="bg-slate-800 hover:bg-slate-900 text-white text-xl font-bold py-4 px-8 rounded-full shadow-lg hover:shadow-xl transition-all flex items-center gap-3 mx-auto"
                  >
                    <RotateCcw className="w-6 h-6" /> 重新开始演示
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* 教师控制台 */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        <div className="bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-2xl border-2 border-slate-200 flex gap-2 items-center">
          <span className="text-sm font-black text-slate-600 mr-2 flex items-center gap-1">
            <Settings className="w-4 h-4" /> 教师快捷控制:
          </span>
          <button onClick={() => setCurrentStep('intro')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-bold text-slate-700 transition-colors">1. 首页</button>
          <button onClick={() => setCurrentStep('rookie-test')} className="px-3 py-1.5 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg text-sm font-bold transition-colors">2. 初级</button>
          <button onClick={() => setCurrentStep('training')} className="px-3 py-1.5 bg-teal-100 hover:bg-teal-200 text-teal-700 rounded-lg text-sm font-bold transition-colors">3. 训练</button>
          <button onClick={() => setCurrentStep('pro-test')} className="px-3 py-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg text-sm font-bold transition-colors">4. 高级</button>
          <div className="w-px h-6 bg-slate-300 mx-1"></div>
          <button onClick={resetApp} className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-sm font-bold transition-colors">重置</button>
        </div>
      </div>
    </div>
  );
}
