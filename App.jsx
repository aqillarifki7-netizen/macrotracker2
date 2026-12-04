import { useState, useEffect, useRef } from "react";

const LOCAL_DB = [
  { name: "Nasi Putih", cal: 130, p: 2.7, c: 28, f: 0.3 },
  { name: "Nasi Merah", cal: 111, p: 2.6, c: 23, f: 0.9 },
  { name: "Ayam Dada (rebus)", cal: 165, p: 31, c: 0, f: 3.6 },
  { name: "Ayam Paha", cal: 209, p: 26, c: 0, f: 11 },
  { name: "Ayam Geprek", cal: 290, p: 25, c: 15, f: 16 },
  { name: "Telur Ayam", cal: 155, p: 13, c: 1.1, f: 11 },
  { name: "Tempe", cal: 192, p: 20, c: 7.6, f: 11 },
  { name: "Tahu", cal: 76, p: 8, c: 1.9, f: 4.8 },
  { name: "Daging Sapi", cal: 250, p: 26, c: 0, f: 15 },
  { name: "Ikan Salmon", cal: 208, p: 20, c: 0, f: 13 },
  { name: "Tuna Kaleng", cal: 116, p: 26, c: 0, f: 0.8 },
  { name: "Udang", cal: 99, p: 24, c: 0.2, f: 0.3 },
  { name: "Indomie Goreng (1 bks 85g)", cal: 380, p: 8, c: 52, f: 16, per: 85 },
  { name: "Roti Tawar", cal: 265, p: 9, c: 49, f: 3.2 },
  { name: "Oatmeal", cal: 389, p: 17, c: 66, f: 6.9 },
  { name: "Ubi Jalar", cal: 86, p: 1.6, c: 20, f: 0.1 },
  { name: "Pisang", cal: 89, p: 1.1, c: 23, f: 0.3 },
  { name: "Alpukat", cal: 160, p: 2, c: 8.5, f: 14.7 },
  { name: "Susu Full Cream", cal: 61, p: 3.2, c: 4.8, f: 3.3 },
  { name: "Kacang Tanah", cal: 567, p: 26, c: 16, f: 49 },
  { name: "Whey Protein", cal: 400, p: 80, c: 10, f: 5 },
  { name: "Selai Kacang", cal: 588, p: 25, c: 20, f: 50 },
  { name: "Nasi Goreng", cal: 168, p: 4.5, c: 24, f: 6 },
  { name: "Rendang", cal: 193, p: 23, c: 3, f: 10 },
  { name: "Tempe Goreng", cal: 336, p: 20, c: 13, f: 24 },
  { name: "Tahu Goreng", cal: 271, p: 17, c: 11, f: 20 },
  { name: "Keju Cheddar", cal: 403, p: 25, c: 1.3, f: 33 },
  { name: "Yogurt", cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: "Granola", cal: 471, p: 10, c: 64, f: 20 },
  { name: "Madu", cal: 304, p: 0.3, c: 82, f: 0 },
];

// Tanggal pake zona waktu HP, bukan UTC
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today = () => dateKey(new Date());
const sanitize = (n) => n.replace(/[^a-zA-Z0-9\-_]/g, "_");

// localStorage helpers
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

async function aiEstimate(foodName) {
  const res = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ food: foodName }),
  });
  if (!res.ok) throw new Error("API error");
  return await res.json();
}

// Perkecil foto sebelum dikirim biar hemat token
async function resizeImage(file, max = 1000, quality = 0.8) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function aiEstimatePhoto(dataUrl) {
  const res = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: dataUrl.split(",")[1] }),
  });
  if (res.status === 422) throw new Error("no_food");
  if (!res.ok) throw new Error("API error");
  return await res.json();
}

function Ring({ pct, size = 90, sw = 8, color, children }) {
  const r = (size - sw) / 2, circ = 2 * Math.PI * r, fill = Math.min(pct, 100);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f3f4f6" strokeWidth={sw} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={sw}
          strokeDasharray={circ} strokeDashoffset={circ - (fill/100)*circ}
          strokeLinecap="round" style={{ transition: "stroke-dashoffset 0.4s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function Bar({ label, cur, max, color }) {
  const pct = max > 0 ? Math.min((cur/max)*100, 100) : 0;
  return (
    <div className="flex-1 min-w-0">
      <div className="flex justify-between text-xs mb-1">
        <span className="font-medium text-gray-600">{label}</span>
        <span className="text-gray-400">{Math.round(cur)}/{max}g</span>
      </div>
      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function App() {
  const [profiles, setProfiles] = useState([]);
  const [cur, setCur] = useState(null);
  const [logs, setLogs] = useState([]);
  const [view, setView] = useState("daily");
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(null);
  const [grams, setGrams] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [tab, setTab] = useState("search");
  const [manual, setManual] = useState({ name:"", cal:"", p:"", c:"", f:"" });
  const [pf, setPf] = useState({ name:"", tdee:"2500", p:"150", c:"300", f:"70" });
  const [photo, setPhoto] = useState("");
  const [items, setItems] = useState([]);
  const [photoNote, setPhotoNote] = useState("");
  const [thumb, setThumb] = useState("");
  const [selDate, setSelDate] = useState(today());
  const [openMeal, setOpenMeal] = useState(null);
  const inputRef = useRef(null);
  const photoReq = useRef(0);

  useEffect(() => {
    const p = store.get("mt-profiles") || [];
    setProfiles(p);
    if (p.length) {
      setCur(p[0].name);
      setLogs(store.get("mt-l-" + sanitize(p[0].name)) || []);
    }
    setLoading(false);
  }, []);

  const switchUser = (name) => { setCur(name); setLogs(store.get("mt-l-" + sanitize(name)) || []); };
  const saveProfiles = (p) => { setProfiles(p); store.set("mt-profiles", p); };
  const saveLogs = (name, l) => {
    // Thumbnail cuma disimpen buat 7 hari terakhir biar storage HP gak penuh
    const limit = new Date(); limit.setDate(limit.getDate() - 6);
    const strip = (day) => ({ ...day, foods: day.foods.map(({ thumb, ...f }) => f) });
    const trimmed = l.map(day => day.date < dateKey(limit) ? strip(day) : day);
    setLogs(trimmed);
    const key = "mt-l-" + sanitize(name);
    if (!store.set(key, trimmed)) store.set(key, trimmed.map(strip));
  };

  const addProfile = () => {
    if (!pf.name.trim()) return;
    const np = { name: pf.name.trim(), tdee:+pf.tdee, p:+pf.p, c:+pf.c, f:+pf.f };
    const up = [...profiles, np];
    saveProfiles(up);
    setCur(np.name); setLogs([]);
    setModal(null); setPf({ name:"", tdee:"2500", p:"150", c:"300", f:"70" });
  };

  const updateTarget = () => {
    const up = profiles.map(p => p.name === cur ? { ...p, tdee:+pf.tdee, p:+pf.p, c:+pf.c, f:+pf.f } : p);
    saveProfiles(up);
    setModal(null);
  };

  const doAiSearch = async () => {
    if (!search.trim()) return;
    setAiLoading(true); setAiError("");
    try {
      const result = await aiEstimate(search.trim());
      setPicked({ ...result, source: "ai" });
    } catch {
      setAiError("Gagal estimasi — coba lagi atau input manual.");
    }
    setAiLoading(false);
  };

  const resetPhoto = () => { photoReq.current++; setPhoto(""); setThumb(""); setItems([]); setPhotoNote(""); setPicked(null); setGrams(""); setAiError(""); setAiLoading(false); };

  const doPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    resetPhoto();
    const id = photoReq.current;
    setAiLoading(true);
    try {
      const dataUrl = await resizeImage(file);
      if (id !== photoReq.current) return;
      setPhoto(dataUrl);
      const small = await resizeImage(file, 120, 0.6);
      if (id !== photoReq.current) return;
      setThumb(small);
      const result = await aiEstimatePhoto(dataUrl);
      if (id !== photoReq.current) return;
      setItems(result.items.map((it, i) => ({ ...it, key: i, grams: it.grams > 0 ? String(Math.round(it.grams)) : "" })));
      setPhotoNote(result.note || "");
    } catch (err) {
      if (id !== photoReq.current) return;
      setAiError(err.message === "no_food" ? "Gak keliatan makanannya, coba foto ulang." : "Gagal baca foto, coba lagi atau input manual.");
    }
    setAiLoading(false);
  };

  const scaled = (food, g) => { const m = g / (food.per || 100); return { name: food.name, grams: g, cal: Math.round(food.cal*m), p:+(food.p*m).toFixed(1), c:+(food.c*m).toFixed(1), f:+(food.f*m).toFixed(1) }; };
  const photoReady = items.length > 0 && items.every(it => +it.grams > 0);
  const photoTotal = items.reduce((a,it) => { const x = scaled(it, +it.grams || 0); return {cal:a.cal+x.cal, p:a.p+x.p, c:a.c+x.c, f:a.f+x.f}; }, {cal:0,p:0,c:0,f:0});

  const addFood = () => {
    let entries;
    if (tab === "photo") {
      if (!photoReady) return;
      const now = Date.now();
      entries = items.map((it, i) => ({ ...scaled(it, +it.grams), id: now + i, mealId: now, thumb }));
    } else if (tab === "manual") {
      if (!manual.name || !manual.cal) return;
      entries = [{ name: manual.name, grams: +grams||0, cal:+manual.cal, p:+manual.p||0, c:+manual.c||0, f:+manual.f||0, id: Date.now() }];
    } else {
      if (!picked || !grams) return;
      entries = [{ ...scaled(picked, +grams), id: Date.now() }];
    }
    const d = selDate;
    const idx = logs.findIndex(l => l.date === d);
    const up = idx >= 0 ? logs.map((l,i) => i===idx ? {...l, foods:[...l.foods, ...entries]} : l) : [...logs, { date: d, foods: entries }].sort((a,b)=>a.date.localeCompare(b.date));
    saveLogs(cur, up);
    closeAdd();
  };

  const removeFood = (fid) => {
    const d = selDate;
    const up = logs.map(l => l.date===d ? {...l, foods: l.foods.filter(f=>f.id!==fid)} : l).filter(l=>l.foods.length>0);
    saveLogs(cur, up);
  };

  const removeMeal = (ids) => {
    if (!window.confirm(`Hapus ${ids.length} item dari makan ini?`)) return;
    const up = logs.map(l => l.date===selDate ? {...l, foods: l.foods.filter(f=>!ids.includes(f.id))} : l).filter(l=>l.foods.length>0);
    saveLogs(cur, up);
  };

  const closeAdd = () => { resetPhoto(); setModal(null); setSearch(""); setPicked(null); setGrams(""); setTab("search"); setManual({name:"",cal:"",p:"",c:"",f:""}); setAiError(""); };

  const profile = profiles.find(p => p.name === cur);
  const todayFoods = (logs.find(l => l.date === selDate)?.foods) || [];
  const tot = todayFoods.reduce((a,f) => ({cal:a.cal+f.cal, p:a.p+f.p, c:a.c+f.c, f:a.f+f.f}), {cal:0,p:0,c:0,f:0});
  // Item dari 1 foto digabung jadi 1 makan (data lama dicocokin lewat fotonya)
  const meals = [];
  todayFoods.forEach(f => {
    const key = f.mealId ? "m" + f.mealId : f.thumb || "f" + f.id;
    const meal = meals.find(m => m.key === key);
    if (meal) meal.foods.push(f); else meals.push({ key, id: f.id, foods: [f] });
  });
  const localFiltered = search.length > 0 ? LOCAL_DB.filter(f => f.name.toLowerCase().includes(search.toLowerCase())) : [];

  const getLast7 = () => {
    const days = [];
    for (let i=6;i>=0;i--) {
      const d = new Date(); d.setDate(d.getDate()-i);
      const ds = dateKey(d);
      const log = logs.find(l=>l.date===ds);
      const t = log ? log.foods.reduce((a,f)=>({cal:a.cal+f.cal,p:a.p+f.p,c:a.c+f.c,f:a.f+f.f}),{cal:0,p:0,c:0,f:0}) : {cal:0,p:0,c:0,f:0};
      days.push({ date:ds, label: d.toLocaleDateString("id-ID",{weekday:"short",day:"numeric"}), ...t, logged:!!log });
    }
    return days;
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-50"><p className="text-gray-400 text-sm">Memuat...</p></div>;

  if (!profiles.length || modal === "newprofile") {
    return (
      <div className="min-h-screen bg-[#f5f2ea] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 w-full max-w-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-1">{profiles.length ? "Profil Baru" : "Selamat Datang 👋"}</h2>
          <p className="text-sm text-gray-500 mb-5">{profiles.length ? "Tambah orang baru." : "Buat profil untuk mulai tracking."}</p>
          {[{l:"Nama",k:"name",ph:"cth: Aqil",t:"text"},{l:"Target Kalori (kcal)",k:"tdee",ph:"2500",t:"number"},{l:"Protein (g)",k:"p",ph:"150",t:"number"},{l:"Karbohidrat (g)",k:"c",ph:"300",t:"number"},{l:"Lemak (g)",k:"f",ph:"70",t:"number"}].map(({l,k,ph,t})=>(
            <div key={k} className="mb-3">
              <label className="text-xs font-medium text-gray-500 block mb-1">{l}</label>
              <input type={t} placeholder={ph} value={pf[k]} onChange={e=>setPf({...pf,[k]:e.target.value})}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b] focus:border-transparent" />
            </div>
          ))}
          <button onClick={addProfile} className="w-full mt-2 py-2.5 bg-[#17362c] text-white font-semibold rounded-xl hover:bg-[#0f261f] transition text-sm">Mulai Tracking</button>
          {profiles.length > 0 && <button onClick={()=>setModal(null)} className="w-full mt-2 py-2 text-gray-500 text-sm">Batal</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f2ea] pb-32">
      <div className="max-w-md mx-auto">
      <div className="px-4 pt-4 pb-2 flex items-center justify-between sticky top-0 z-20 bg-[#f5f2ea]/95 backdrop-blur">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-[#8a8577]">Macro Tracker</p>
          <select value={cur} onChange={e=>switchUser(e.target.value)} className="font-extrabold text-[#17362c] bg-transparent focus:outline-none text-2xl cursor-pointer -ml-1">
            {profiles.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setModal("newprofile")} className="text-xs px-3 py-2 bg-white text-[#17362c] rounded-full font-semibold shadow-sm">+ Profil</button>
          <button aria-label="Edit target" onClick={()=>{setModal("edit");setPf({tdee:String(profile.tdee),p:String(profile.p),c:String(profile.c),f:String(profile.f)});}} className="w-9 h-9 bg-white rounded-full shadow-sm">⚙️</button>
        </div>
      </div>

      {modal === "edit" && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <h3 className="text-sm font-bold text-gray-700 mb-3">Edit Target — {cur}</h3>
          <div className="grid grid-cols-2 gap-3">
            {[{l:"Kalori (kcal)",k:"tdee"},{l:"Protein (g)",k:"p"},{l:"Karbo (g)",k:"c"},{l:"Lemak (g)",k:"f"}].map(({l,k})=>(
              <div key={k}>
                <label className="text-xs text-gray-500">{l}</label>
                <input type="number" value={pf[k]} onChange={e=>setPf({...pf,[k]:e.target.value})}
                  className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={updateTarget} className="flex-1 py-2 bg-[#17362c] text-white rounded-xl text-sm font-semibold hover:bg-[#0f261f] transition">Simpan</button>
            <button onClick={()=>setModal(null)} className="px-4 py-2 text-gray-500 text-sm rounded-xl hover:bg-gray-100 transition">Batal</button>
          </div>
        </div>
      )}

      <div className="flex gap-1 mx-4 mt-2 bg-[#e9e4d8] rounded-full p-1">
        {[["daily","Harian"],["weekly","Mingguan"]].map(([v,l])=>(
          <button key={v} onClick={()=>setView(v)} className={`flex-1 py-2 text-sm font-semibold rounded-full transition ${view===v?"bg-white text-[#17362c] shadow-sm":"text-[#8a8577]"}`}>{l}</button>
        ))}
      </div>

      {view === "daily" && profile && (()=>{
        const left = Math.round(profile.tdee - tot.cal);
        const pct = profile.tdee > 0 ? Math.min((tot.cal / profile.tdee) * 100, 100) : 0;
        const isToday = selDate === today();
        return (
        <div className="px-4 mt-4 space-y-4">
          <div className="grid grid-cols-7 gap-1.5">
            {getLast7().map(d=>{
              const on = d.date === selDate;
              const date = new Date(d.date + "T00:00:00");
              return (
                <button key={d.date} onClick={()=>setSelDate(d.date)} aria-pressed={on}
                  className={`rounded-2xl py-2 flex flex-col items-center gap-0.5 transition ${on?"bg-[#17362c] text-white":"bg-white text-[#17362c]"}`}>
                  <span className={`text-[10px] ${on?"text-white/70":"text-[#8a8577]"}`}>{date.toLocaleDateString("id-ID",{weekday:"short"})}</span>
                  <span className="text-sm font-bold">{date.getDate()}</span>
                  <span className={`w-5 h-1 rounded-full overflow-hidden ${on?"bg-white/20":"bg-[#e9e4d8]"}`}>
                    <span className="block h-full bg-[#f28c4b]" style={{width:`${profile.tdee>0?Math.min(d.cal/profile.tdee*100,100):0}%`}} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="bg-[#17362c] rounded-3xl p-5 text-white shadow-lg">
            <p className="text-xs text-white/60">{left >= 0 ? "Sisa kalori" : "Lewat target"} {isToday ? "hari ini" : new Date(selDate+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short"})}</p>
            <p className="text-6xl font-extrabold tracking-tight mt-1">{Math.abs(left)}<span className="text-base font-medium text-white/60 ml-2">kcal</span></p>
            <div className="h-3 bg-white/15 rounded-full overflow-hidden mt-4">
              <div className="h-full bg-[#f28c4b] rounded-full transition-all duration-500" style={{width:`${pct}%`}} />
            </div>
            <p className="text-xs text-white/60 mt-2">{Math.round(tot.cal)} masuk dari target {profile.tdee}</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[["Protein","p","#4a7c59"],["Karbo","c","#e0a526"],["Lemak","f","#c8553d"]].map(([l,k,color])=>{
              const rest = Math.round(profile[k] - tot[k]);
              return (
                <div key={k} className="bg-white rounded-2xl p-3 shadow-sm">
                  <p className="text-xl font-extrabold text-[#17362c]">{Math.abs(rest)}g</p>
                  <p className="text-[11px] text-[#8a8577]">{l} {rest>=0?"sisa":"lebih"}</p>
                  <div className="h-1.5 bg-[#e9e4d8] rounded-full overflow-hidden mt-2">
                    <div className="h-full rounded-full transition-all duration-300" style={{width:`${profile[k]>0?Math.min(tot[k]/profile[k]*100,100):0}%`,backgroundColor:color}} />
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#17362c] mb-2">Makanan {isToday ? "hari ini" : "tanggal ini"}</h3>
            {!todayFoods.length ? (
              <div className="py-10 text-center text-sm text-[#8a8577] border border-dashed border-[#d6cfbd] rounded-2xl">Belum ada makanan. Tekan tombol Tambah.</div>
            ) : (
              <div className="space-y-2.5">
                {[...meals].reverse().map(meal=>{
                  if (meal.foods.length === 1) {
                    const f = meal.foods[0];
                    return (
                  <div key={f.id} className="bg-white rounded-2xl p-2.5 shadow-sm flex items-center gap-3">
                    {f.thumb
                      ? <img src={f.thumb} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                      : <div className="w-16 h-16 rounded-xl bg-[#e9e4d8] flex items-center justify-center text-xl font-extrabold text-[#17362c] shrink-0">{f.name.charAt(0).toUpperCase()}</div>}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#17362c] truncate">{f.name}</p>
                      <p className="text-xs text-[#8a8577]">{f.grams}g · <strong className="text-[#17362c]">{f.cal} kcal</strong></p>
                      <p className="text-[11px] mt-1 flex gap-2.5">
                        <span className="text-[#4a7c59]">P {f.p}g</span><span className="text-[#a87a10]">K {f.c}g</span><span className="text-[#c8553d]">L {f.f}g</span>
                      </p>
                    </div>
                    <button aria-label={`Hapus ${f.name}`} onClick={()=>removeFood(f.id)} className="text-[#b9b2a0] hover:text-[#c8553d] text-xl px-2">×</button>
                  </div>
                    );
                  }
                  const sum = meal.foods.reduce((a,f)=>({grams:a.grams+f.grams,cal:a.cal+f.cal,p:a.p+f.p,c:a.c+f.c,f:a.f+f.f}),{grams:0,cal:0,p:0,c:0,f:0});
                  const open = openMeal === meal.id;
                  const photoThumb = meal.foods.find(f=>f.thumb)?.thumb;
                  const title = meal.foods.map(f=>f.name).join(", ");
                  return (
                    <div key={meal.id} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                      <button onClick={()=>setOpenMeal(open?null:meal.id)} aria-expanded={open} className="w-full text-left p-2.5 flex items-center gap-3">
                        {photoThumb
                          ? <img src={photoThumb} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                          : <div className="w-16 h-16 rounded-xl bg-[#e9e4d8] shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#17362c] truncate">{title}</p>
                          <p className="text-xs text-[#8a8577]">{meal.foods.length} item · {Math.round(sum.grams)}g · <strong className="text-[#17362c]">{Math.round(sum.cal)} kcal</strong></p>
                          <p className="text-[11px] mt-1 flex gap-2.5">
                            <span className="text-[#4a7c59]">P {+sum.p.toFixed(1)}g</span><span className="text-[#a87a10]">K {+sum.c.toFixed(1)}g</span><span className="text-[#c8553d]">L {+sum.f.toFixed(1)}g</span>
                          </p>
                        </div>
                        <span className={`text-[#b9b2a0] px-2 transition-transform ${open?"rotate-180":""}`}>▾</span>
                      </button>
                      {open && (
                        <div className="border-t border-[#eee9dd] px-3 pb-2">
                          {meal.foods.map(f=>(
                            <div key={f.id} className="flex items-center gap-2 py-2 border-b border-[#f3efe5]">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-[#17362c]">{f.name}</p>
                                <p className="text-[11px] text-[#8a8577]">{f.grams}g · {f.cal} kcal · P{f.p} · K{f.c} · L{f.f}</p>
                              </div>
                              <button aria-label={`Hapus ${f.name}`} onClick={()=>removeFood(f.id)} className="text-[#b9b2a0] hover:text-[#c8553d] text-xl px-2">×</button>
                            </div>
                          ))}
                          <button onClick={()=>removeMeal(meal.foods.map(f=>f.id))} className="w-full py-2 text-xs font-semibold text-[#c8553d]">Hapus semua</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="fixed bottom-6 inset-x-0 z-20 pointer-events-none">
            <div className="max-w-md mx-auto px-4 flex justify-end">
              <button onClick={()=>setModal("add")} className="pointer-events-auto px-6 py-4 bg-[#f28c4b] text-[#17362c] font-extrabold rounded-full shadow-xl text-sm">+ Tambah</button>
            </div>
          </div>
        </div>
        );
      })()}

      {view === "weekly" && profile && (()=>{
        const days = getLast7();
        const avg = { cal:days.reduce((a,d)=>a+d.cal,0)/7, p:days.reduce((a,d)=>a+d.p,0)/7, c:days.reduce((a,d)=>a+d.c,0)/7, f:days.reduce((a,d)=>a+d.f,0)/7 };
        const hit = days.filter(d=>d.cal>=profile.tdee*0.9).length;
        return (
          <div className="px-4 mt-4 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-700 mb-4">Rata-rata 7 Hari</h3>
              <div className="flex items-center gap-5">
                <Ring pct={profile.tdee>0?(avg.cal/profile.tdee)*100:0} size={90} sw={8} color={avg.cal>=profile.tdee*0.9?"#4a7c59":"#e0a526"}>
                  <span className="text-base font-bold text-gray-800">{Math.round(avg.cal)}</span>
                  <span className="text-[10px] text-gray-400">avg</span>
                </Ring>
                <div className="flex-1 space-y-2.5">
                  <Bar label="Protein" cur={avg.p} max={profile.p} color="#4a7c59" />
                  <Bar label="Karbo" cur={avg.c} max={profile.c} color="#e0a526" />
                  <Bar label="Lemak" cur={avg.f} max={profile.f} color="#c8553d" />
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-4 text-center">{hit}/7 hari ≥90% target {hit>=5?"🔥":hit>=3?"👍":"💪"}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-gray-700 mb-3">Detail Harian</h3>
              <div className="space-y-2">
                {days.map(d=>(
                  <div key={d.date} className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-16 shrink-0">{d.label}</span>
                    <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden relative">
                      <div className="h-full rounded-full transition-all duration-500"
                        style={{width:`${Math.min((d.cal/profile.tdee)*100,100)}%`, backgroundColor:d.logged?(d.cal>=profile.tdee*0.9?"#4a7c59":"#e0a526"):"#e5e7eb"}} />
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-gray-600">
                        {d.logged?`${Math.round(d.cal)} kcal`:"—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      </div>

      {modal === "add" && (
        <div className="fixed inset-0 bg-black/40 z-30 flex items-end sm:items-center justify-center" onClick={e=>{if(e.target===e.currentTarget) closeAdd();}}>
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
              <h3 className="font-bold text-gray-800 text-sm">Tambah Makanan{selDate !== today() && ` · ${new Date(selDate+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short"})}`}</h3>
              <button onClick={closeAdd} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
            </div>

            <div className="flex gap-1 mx-4 mt-3 bg-gray-100 rounded-lg p-0.5 shrink-0">
              {[["search","🔍 Cari"],["photo","📷 Foto"],["manual","✏️ Manual"]].map(([t,l])=>(
                <button key={t} onClick={()=>{resetPhoto();setTab(t);setSearch("");}}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition ${tab===t?"bg-white text-gray-800 shadow-sm":"text-gray-500"}`}>{l}</button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
              {tab !== "manual" ? (
                <>
                  {tab === "photo" && (
                    <div className="mb-3">
                      {photo && <img src={photo} alt="Foto makanan" className="w-full max-h-48 object-cover rounded-xl mb-2" />}
                      <label className={`block w-full py-3 text-center border border-dashed border-[#f28c4b] text-[#b4561d] rounded-xl text-sm font-semibold cursor-pointer ${aiLoading?"opacity-50 pointer-events-none":""}`}>
                        {photo ? "📷 Ganti foto" : "📷 Ambil / pilih foto"}
                        <input type="file" accept="image/*" onChange={doPhoto} className="hidden" />
                      </label>
                    </div>
                  )}
                  {tab === "search" && (
                  <div className="flex gap-2 mb-3">
                    <input ref={inputRef} type="text" placeholder="Ketik makanan apapun..." value={search}
                      onChange={e=>{setSearch(e.target.value);setPicked(null);setAiError("");}}
                      onKeyDown={e=>{if(e.key==="Enter" && search.trim()) doAiSearch();}}
                      className="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                    {search.trim() && (
                      <button onClick={doAiSearch} disabled={aiLoading}
                        className="px-3 py-2.5 bg-[#f28c4b] text-white rounded-xl text-xs font-semibold hover:bg-[#e07a38] disabled:opacity-50 transition whitespace-nowrap shrink-0">
                        {aiLoading ? "..." : "🤖 AI"}
                      </button>
                    )}
                  </div>
                  )}

                  {aiLoading && (
                    <div className="flex items-center gap-2 py-4 justify-center">
                      <div className="w-4 h-4 border-2 border-[#f28c4b] border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-500">Estimasi macro...</span>
                    </div>
                  )}

                  {aiError && <p className="text-xs text-red-500 mb-3 text-center">{aiError}</p>}

                  {tab === "photo" && items.length > 0 && !aiLoading && (
                    <div className="space-y-2">
                      <p className="text-[11px] text-gray-400">Gram tebakan AI, edit kalo beda. Tekan × buat buang item.</p>
                      {items.map(it => {
                        const x = scaled(it, +it.grams || 0);
                        return (
                          <div key={it.key} className="border border-[#f6cfb2] bg-[#fdf1e8] rounded-xl p-3 flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-800">{it.name}</p>
                              <p className="text-xs text-gray-600 mt-0.5">{x.cal} kcal · P{x.p} · C{x.c} · F{x.f}</p>
                            </div>
                            <input type="number" inputMode="numeric" aria-label={`Gram ${it.name}`} value={it.grams}
                              onChange={e=>setItems(items.map(o=>o.key===it.key?{...o,grams:e.target.value}:o))}
                              className="w-20 px-2 py-2 text-base text-right border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                            <span className="text-xs text-gray-400">g</span>
                            <button aria-label={`Buang ${it.name}`} onClick={()=>setItems(items.filter(o=>o.key!==it.key))} className="text-gray-400 hover:text-red-400 text-lg px-1">×</button>
                          </div>
                        );
                      })}
                      <div className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
                        Total: <strong>{Math.round(photoTotal.cal)} kcal</strong> · P{photoTotal.p.toFixed(1)} · C{photoTotal.c.toFixed(1)} · F{photoTotal.f.toFixed(1)}
                      </div>
                      {photoNote && <p className="text-[11px] text-gray-400 italic">{photoNote}</p>}
                    </div>
                  )}

                  {picked && !aiLoading && (
                    <div className={`border rounded-xl p-3 mb-3 ${picked.source==="ai" ? "bg-[#fdf1e8] border-[#f6cfb2]" : "bg-[#eef3ee] border-[#cddccf]"}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-gray-800">{picked.name}</p>
                            {picked.source==="ai" && <span className="text-[10px] bg-[#fbe0cd] text-[#b4561d] px-1.5 py-0.5 rounded-full font-medium">AI</span>}
                          </div>
                          <p className="text-xs text-gray-600 mt-1">Per {picked.per||100}g: {picked.cal} kcal · P{picked.p} · C{picked.c} · F{picked.f}</p>
                          {picked.note && <p className="text-[11px] text-gray-400 mt-1 italic">{picked.note}</p>}
                        </div>
                        <button onClick={()=>{setPicked(null);setSearch("");inputRef.current?.focus();}} className="text-xs text-gray-400 hover:text-gray-600 underline ml-2 shrink-0">Ganti</button>
                      </div>
                    </div>
                  )}

                  {tab === "search" && !picked && !aiLoading && search.length > 0 && localFiltered.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[11px] text-gray-400 mb-1.5 font-medium uppercase tracking-wide">Hasil Lokal</p>
                      <div className="space-y-0.5 max-h-36 overflow-y-auto">
                        {localFiltered.slice(0,8).map((f,i)=>(
                          <button key={i} onClick={()=>setPicked({...f, source:"local"})}
                            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-gray-50 transition">
                            <p className="text-sm font-medium text-gray-700">{f.name}</p>
                            <p className="text-xs text-gray-400">Per {f.per||100}g: {f.cal} kcal · P{f.p} · C{f.c} · F{f.f}</p>
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-gray-400 mt-2 text-center">Gak nemu? Tekan <span className="font-semibold text-[#b4561d]">🤖 AI</span> buat estimasi</p>
                    </div>
                  )}

                  {tab === "search" && !picked && !aiLoading && search.length > 0 && !localFiltered.length && !aiError && (
                    <p className="text-sm text-gray-400 text-center py-4">Tekan <span className="font-semibold text-[#b4561d]">🤖 AI</span> buat estimasi macro</p>
                  )}

                  {tab === "search" && !picked && !aiLoading && !search.length && (
                    <p className="text-sm text-gray-400 text-center py-6">Ketik nama makanan apapun — AI bakal estimasi macro-nya.</p>
                  )}

                  {picked && !aiLoading && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">Berapa gram?</label>
                      <input type="number" placeholder="cth: 200" value={grams}
                        onChange={e=>setGrams(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                      {grams && +grams > 0 && (
                        <div className="mt-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                          Estimasi: <strong>{Math.round(picked.cal*(+grams/(picked.per||100)))} kcal</strong> ·{" "}
                          P{(picked.p*(+grams/(picked.per||100))).toFixed(1)} ·{" "}
                          C{(picked.c*(+grams/(picked.per||100))).toFixed(1)} ·{" "}
                          F{(picked.f*(+grams/(picked.per||100))).toFixed(1)}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-gray-500">Nama Makanan</label>
                    <input type="text" placeholder="cth: Chicken Katsu" value={manual.name} onChange={e=>setManual({...manual,name:e.target.value})}
                      className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500">Gram</label>
                    <input type="number" placeholder="200" value={grams} onChange={e=>setGrams(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[{l:"Kalori (kcal)",k:"cal"},{l:"Protein (g)",k:"p"},{l:"Karbo (g)",k:"c"},{l:"Lemak (g)",k:"f"}].map(({l,k})=>(
                      <div key={k}>
                        <label className="text-xs text-gray-500">{l}</label>
                        <input type="number" value={manual[k]} onChange={e=>setManual({...manual,[k]:e.target.value})}
                          className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#f28c4b]" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 pb-4 pt-2 border-t border-gray-100 shrink-0">
              <button onClick={addFood}
                disabled={tab==="manual" ? (!manual.name||!manual.cal) : tab==="photo" ? (!photoReady||aiLoading) : (!picked||!grams||aiLoading)}
                className="w-full py-3 bg-[#17362c] text-white font-semibold rounded-xl hover:bg-[#0f261f] transition text-sm disabled:opacity-40 disabled:cursor-not-allowed">
                Tambahkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
