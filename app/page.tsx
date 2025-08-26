'use client';

import dynamic from 'next/dynamic';
import Script from 'next/script';
import { useState } from 'react';

const ARTryOn = dynamic(() => import('@/components/ARTryOn'), { ssr: false });

type BeautyCategory = 'lips' | 'eyes' | 'cheeks' | 'foundation' | 'clothing';

export default function Home() {
  const [activeCategory, setActiveCategory] = useState<BeautyCategory>('lips');
  const [lipShade, setLipShade] = useState('#d21f3c');
  const [eyeShade, setEyeShade] = useState('#3b82f6');
  const [cheekShade, setCheekShade] = useState('#f472b6');
  const [foundationShade, setfoundationShade] = useState('#8B4513');
  const [clothingItem, setClothingItem] = useState('dress1');

  const getActiveShade = () => {
    switch (activeCategory) {
      case 'lips': return lipShade;
      case 'eyes': return eyeShade;
      case 'cheeks': return cheekShade;
      case 'foundation': return foundationShade;
      default: return '#000000';
    }
  };
  const getActiveSetter = () => {
    switch (activeCategory) {
      case 'lips': return setLipShade;
      case 'eyes': return setEyeShade;
      case 'cheeks': return setCheekShade;
      case 'foundation': return setfoundationShade;
      default: return () => {};
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-100 container mx-auto px-4 py-8">
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
            StyleAI – Complete AR Beauty Studio
          </h1>
          <p className="text-gray-600 mt-2">Virtual try-on for makeup, foundation, and clothing with real-time AR</p>
        </div>
        <a
          href="https://github.com"
          target="_blank"
          className="px-4 py-2 bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow flex items-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
          Documentation
        </a>
      </header>

      {/* MediaPipe via CDN */}
      // keep your Home component as before but ensure these scripts are present (they must be loaded before user clicks Start Camera)
<Script src="https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js" strategy="afterInteractive" />
<Script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js" strategy="afterInteractive" />
<Script src="https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js" strategy="afterInteractive" />


      <section className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white rounded-2xl shadow-xl p-6">
          <ARTryOn
            shade={getActiveShade()}
            category={activeCategory}
            clothingItem={clothingItem}
          />
        </div>

        <aside className="space-y-6">
          {/* Category Selector */}
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <h2 className="font-semibold text-lg mb-3 text-gray-800">Try-On Category</h2>
            <div className="grid grid-cols-3 gap-2">
              {(['lips', 'eyes', 'cheeks', 'foundation', 'clothing'] as BeautyCategory[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setActiveCategory(c)}
                  className={`p-3 rounded-lg text-sm font-medium transition-all ${
                    activeCategory === c
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Color Picker */}
          {activeCategory !== 'clothing' && (
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <h2 className="font-semibold text-lg mb-3 text-gray-800">
                {activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1)} Color
              </h2>
              <div className="flex items-center gap-3 flex-wrap mb-4">
                {getColorOptions(activeCategory).map((color) => (
                  <button
                    key={color}
                    onClick={() => getActiveSetter()(color)}
                    className="w-8 h-8 rounded-full border-2 border-white shadow-md transition-transform hover:scale-110"
                    style={{ backgroundColor: color }}
                    aria-label={`Color ${color}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={getActiveShade()}
                  onChange={(e) => getActiveSetter()(e.target.value)}
                  className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer"
                />
                <span className="text-sm text-gray-600">Custom color</span>
              </div>
            </div>
          )}

          {/* Clothing Selector */}
          {activeCategory === 'clothing' && (
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <h2 className="font-semibold text-lg mb-3 text-gray-800">Clothing Items</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'dress1', name: 'Summer Dress', color: '#FF6B6B' },
                  { id: 'dress2', name: 'Evening Gown', color: '#4ECDC4' },
                  { id: 'top1', name: 'Blouse', color: '#45B7D1' },
                  { id: 'top2', name: 'Crop Top', color: '#F9A826' },
                  { id: 'jacket1', name: 'Denim Jacket', color: '#6A89CC' },
                  { id: 'jacket2', name: 'Leather Jacket', color: '#1E272E' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setClothingItem(item.id)}
                    className={`p-3 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                      clothingItem === item.id ? 'ring-2 ring-pink-500 bg-pink-50' : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <StylistCard />
        </aside>
      </section>

      <footer className="mt-12 text-center text-sm text-gray-500">
        Built with ❤️ using Next.js, MediaPipe, and AI
      </footer>
    </main>
  );
}

function getColorOptions(category: BeautyCategory): string[] {
  switch (category) {
    case 'lips':
      return ['#d21f3c', '#b2175a', '#f472b6', '#ef4444', '#fb7185', '#be123c', '#9f1239', '#881337'];
    case 'eyes':
      return ['#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#06b6d4', '#0ea5e9', '#1d4ed8'];
    case 'cheeks':
      return ['#f472b6', '#fb7185', '#fda4af', '#fecdd3', '#f9a8d4', '#f0abfc', '#e879f9', '#d946ef'];
    case 'foundation':
      return ['#8B4513', '#A52A2A', '#000000', '#654321', '#D2B48C', '#FFD700', '#C0C0C0', '#FF0000'];
    default:
      return [];
  }
}

function StylistCard() {
  const [loading, setLoading] = useState(false);
  const [tip, setTip] = useState<string>('');
  const [err, setErr] = useState<string>('');

  async function getTip() {
    try {
      setLoading(true); setErr('');
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ occasion: 'casual day out', preference: 'bold lip' }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setTip(data.tip || '');
    } catch (e: any) {
      setErr(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-lg text-gray-800">AI Stylist</h2>
        <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full font-medium">OpenAI</span>
      </div>
      <p className="text-sm text-gray-600 mb-4">Get personalized style recommendations for your look.</p>
      <button
        onClick={getTip}
        disabled={loading}
        className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white py-2.5 rounded-lg font-medium hover:from-pink-600 hover:to-purple-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Thinking…
          </>
        ) : (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
            Get Style Tip
          </>
        )}
      </button>
      {tip && <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100"><p className="text-sm text-blue-800">{tip}</p></div>}
      {err && <div className="mt-4 p-3 bg-red-50 rounded-lg border border-red-100"><p className="text-sm text-red-800">{err}</p></div>}
    </div>
  );
}
