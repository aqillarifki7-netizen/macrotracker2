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
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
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
async function resizeImage(file, max = 1000) {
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
    return canvas.toDataURL("image/jpeg", 0.8);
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
  const saveLogs = (name, l) => { setLogs(l); store.set("mt-l-" + sanitize(name), l); };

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

  const resetPhoto = () => { photoReq.current++; setPhoto(""); setPicked(null); setGrams(""); setAiError(""); setAiLoading(false); };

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
      const result = await aiEstimatePhoto(dataUrl);
      if (id !== photoReq.current) return;
      setPicked({ ...result, source: "ai" });
      setGrams(result.grams > 0 ? String(Math.round(result.grams)) : "");
    } catch (err) {
      if (id !== photoReq.current) return;
      setAiError(err.message === "no_food" ? "Gak keliatan makanannya, coba foto ulang." : "Gagal baca foto, coba lagi atau input manual.");
    }
    setAiLoading(false);
  };

  const addFood = () => {
    let entry;
    if (tab === "manual") {
      if (!manual.name || !manual.cal) return;
      entry = { name: manual.name, grams: +grams||0, cal:+manual.cal, p:+manual.p||0, c:+manual.c||0, f:+manual.f||0, id: Date.now() };
    } else {
      if (!picked || !grams) return;
      const g = +grams, base = picked.per || 100, m = g / base;
      entry = { name: picked.name, grams: g, cal: Math.round(picked.cal*m), p:+(picked.p*m).toFixed(1), c:+(picked.c*m).toFixed(1), f:+(picked.f*m).toFixed(1), id: Date.now() };
    }
    const d = today();
    const idx = logs.findIndex(l => l.date === d);
    const up = idx >= 0 ? logs.map((l,i) => i===idx ? {...l, foods:[...l.foods, entry]} : l) : [...logs, { date: d, foods: [entry] }];
    saveLogs(cur, up);
    closeAdd();
  };

  const removeFood = (fid) => {
    const d = today();
    const up = logs.map(l => l.date===d ? {...l, foods: l.foods.filter(f=>f.id!==fid)} : l).filter(l=>l.foods.length>0);
    saveLogs(cur, up);
  };

  const closeAdd = () => { resetPhoto(); setModal(null); setSearch(""); setPicked(null); setGrams(""); setTab("search"); setManual({name:"",cal:"",p:"",c:"",f:""}); setAiError(""); };

  const profile = profiles.find(p => p.name === cur);
  const todayFoods = (logs.find(l => l.date === today())?.foods) || [];
  const tot = todayFoods.reduce((a,f) => ({cal:a.cal+f.cal, p:a.p+f.p, c:a.c+f.c, f:a.f+f.f}), {cal:0,p:0,c:0,f:0});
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 w-full max-w-sm">
          <h2 className="text-lg font-bold text-gray-800 mb-1">{profiles.length ? "Profil Baru" : "Selamat Datang 👋"}</h2>
          <p className="text-sm text-gray-500 mb-5">{profiles.length ? "Tambah orang baru." : "Buat profil untuk mulai tracking."}</p>
          {[{l:"Nama",k:"name",ph:"cth: Aqil",t:"text"},{l:"Target Kalori (kcal)",k:"tdee",ph:"2500",t:"number"},{l:"Protein (g)",k:"p",ph:"150",t:"number"},{l:"Karbohidrat (g)",k:"c",ph:"300",t:"number"},{l:"Lemak (g)",k:"f",ph:"70",t:"number"}].map(({l,k,ph,t})=>(
            <div key={k} className="mb-3">
              <label className="text-xs font-medium text-gray-500 block mb-1">{l}</label>
              <input type={t} placeholder={ph} value={pf[k]} onChange={e=>setPf({...pf,[k]:e.target.value})}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent" />
            </div>
          ))}
          <button onClick={addProfile} className="w-full mt-2 py-2.5 bg-emerald-500 text-white font-semibold rounded-xl hover:bg-emerald-600 transition text-sm">Mulai Tracking</button>
          {profiles.length > 0 && <button onClick={()=>setModal(null)} className="w-full mt-2 py-2 text-gray-500 text-sm">Batal</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <div className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <span className="text-lg">🥗</span>
          <select value={cur} onChange={e=>switchUser(e.target.value)} className="font-bold text-gray-800 bg-transparent focus:outline-none text-base cursor-pointer">
            {profiles.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={()=>setModal("newprofile")} className="text-xs px-2.5 py-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg font-medium transition">+ Profil</button>
          <button onClick={()=>{setModal("edit");setPf({tdee:String(profile.tdee),p:String(profile.p),c:String(profile.c),f:String(profile.f)});}} className="text-xs px-2.5 py-1.5 text-gray-500 hover:bg-gray-100 rounded-lg transition">⚙️</button>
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
                  className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={updateTarget} className="flex-1 py-2 bg-emerald-500 text-white rounded-xl text-sm font-semibold hover:bg-emerald-600 transition">Simpan</button>
            <button onClick={()=>setModal(null)} className="px-4 py-2 text-gray-500 text-sm rounded-xl hover:bg-gray-100 transition">Batal</button>
          </div>
        </div>
      )}

      <div className="flex gap-1 mx-4 mt-3 bg-gray-100 rounded-xl p-1">
        {[["daily","Hari Ini"],["weekly","Mingguan"]].map(([v,l])=>(
          <button key={v} onClick={()=>setView(v)} className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${view===v?"bg-white text-gray-800 shadow-sm":"text-gray-500"}`}>{l}</button>
        ))}
      </div>

      {view === "daily" && profile && (
        <div className="px-4 mt-4 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-center gap-5">
            <Ring pct={profile.tdee>0?(tot.cal/profile.tdee)*100:0} size={100} sw={9} color="#10b981">
              <span className="text-lg font-bold text-gray-800">{Math.round(tot.cal)}</span>
              <span className="text-[10px] text-gray-400">/ {profile.tdee}</span>
            </Ring>
            <div className="flex-1 space-y-3">
              <Bar label="Protein" cur={tot.p} max={profile.p} color="#6366f1" />
              <Bar label="Karbo" cur={tot.c} max={profile.c} color="#f59e0b" />
              <Bar label="Lemak" cur={tot.f} max={profile.f} color="#ef4444" />
            </div>
          </div>

          {profile.tdee - tot.cal > 0 && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 text-sm text-emerald-700">
              Sisa <strong>{Math.round(profile.tdee - tot.cal)} kcal</strong> lagi hari ini. Gas terus! 💪
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
              <h3 className="text-sm font-bold text-gray-700">Log Makanan</h3>
              <span className="text-xs text-gray-400">{new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"short"})}</span>
            </div>
            {!todayFoods.length ? (
              <div className="py-8 text-center text-sm text-gray-400">Belum ada makanan hari ini</div>
            ) : (
              <div className="divide-y divide-gray-50">
                {todayFoods.map(f=>(
                  <div key={f.id} className="px-4 py-3 flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-700 truncate">{f.name} · {f.grams}g</p>
                      <p className="text-xs text-gray-400 mt-0.5">{f.cal} kcal · P{f.p} · C{f.c} · F{f.f}</p>
                    </div>
                    <button onClick={()=>removeFood(f.id)} className="text-gray-300 hover:text-red-400 text-lg transition ml-2 shrink-0">×</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button onClick={()=>setModal("add")} className="w-full py-3 bg-emerald-500 text-white font-semibold rounded-2xl hover:bg-emerald-600 transition shadow-sm text-sm">+ Tambah Makanan</button>
        </div>
      )}

      {view === "weekly" && profile && (()=>{
        const days = getLast7();
        const avg = { cal:days.reduce((a,d)=>a+d.cal,0)/7, p:days.reduce((a,d)=>a+d.p,0)/7, c:days.reduce((a,d)=>a+d.c,0)/7, f:days.reduce((a,d)=>a+d.f,0)/7 };
        const hit = days.filter(d=>d.cal>=profile.tdee*0.9).length;
        return (
          <div className="px-4 mt-4 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-700 mb-4">Rata-rata 7 Hari</h3>
              <div className="flex items-center gap-5">
                <Ring pct={profile.tdee>0?(avg.cal/profile.tdee)*100:0} size={90} sw={8} color={avg.cal>=profile.tdee*0.9?"#10b981":"#f59e0b"}>
                  <span className="text-base font-bold text-gray-800">{Math.round(avg.cal)}</span>
                  <span className="text-[10px] text-gray-400">avg</span>
                </Ring>
                <div className="flex-1 space-y-2.5">
                  <Bar label="Protein" cur={avg.p} max={profile.p} color="#6366f1" />
                  <Bar label="Karbo" cur={avg.c} max={profile.c} color="#f59e0b" />
                  <Bar label="Lemak" cur={avg.f} max={profile.f} color="#ef4444" />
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
                        style={{width:`${Math.min((d.cal/profile.tdee)*100,100)}%`, backgroundColor:d.logged?(d.cal>=profile.tdee*0.9?"#10b981":"#f59e0b"):"#e5e7eb"}} />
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

      {modal === "add" && (
        <div className="fixed inset-0 bg-black/40 z-30 flex items-end sm:items-center justify-center" onClick={e=>{if(e.target===e.currentTarget) closeAdd();}}>
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
              <h3 className="font-bold text-gray-800 text-sm">Tambah Makanan</h3>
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
                      <label className={`block w-full py-3 text-center border border-dashed border-indigo-300 text-indigo-600 rounded-xl text-sm font-semibold cursor-pointer ${aiLoading?"opacity-50 pointer-events-none":""}`}>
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
                      className="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                    {search.trim() && (
                      <button onClick={doAiSearch} disabled={aiLoading}
                        className="px-3 py-2.5 bg-indigo-500 text-white rounded-xl text-xs font-semibold hover:bg-indigo-600 disabled:opacity-50 transition whitespace-nowrap shrink-0">
                        {aiLoading ? "..." : "🤖 AI"}
                      </button>
                    )}
                  </div>
                  )}

                  {aiLoading && (
                    <div className="flex items-center gap-2 py-4 justify-center">
                      <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-500">Estimasi macro...</span>
                    </div>
                  )}

                  {aiError && <p className="text-xs text-red-500 mb-3 text-center">{aiError}</p>}

                  {picked && !aiLoading && (
                    <div className={`border rounded-xl p-3 mb-3 ${picked.source==="ai" ? "bg-indigo-50 border-indigo-200" : "bg-emerald-50 border-emerald-200"}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-gray-800">{picked.name}</p>
                            {picked.source==="ai" && <span className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full font-medium">AI</span>}
                          </div>
                          <p className="text-xs text-gray-600 mt-1">Per {picked.per||100}g: {picked.cal} kcal · P{picked.p} · C{picked.c} · F{picked.f}</p>
                          {picked.note && <p className="text-[11px] text-gray-400 mt-1 italic">{picked.note}</p>}
                        </div>
                        <button onClick={()=>{if(tab==="photo"){resetPhoto();return;}setPicked(null);setSearch("");inputRef.current?.focus();}} className="text-xs text-gray-400 hover:text-gray-600 underline ml-2 shrink-0">Ganti</button>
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
                      <p className="text-[11px] text-gray-400 mt-2 text-center">Gak nemu? Tekan <span className="font-semibold text-indigo-500">🤖 AI</span> buat estimasi</p>
                    </div>
                  )}

                  {tab === "search" && !picked && !aiLoading && search.length > 0 && !localFiltered.length && !aiError && (
                    <p className="text-sm text-gray-400 text-center py-4">Tekan <span className="font-semibold text-indigo-500">🤖 AI</span> buat estimasi macro</p>
                  )}

                  {tab === "search" && !picked && !aiLoading && !search.length && (
                    <p className="text-sm text-gray-400 text-center py-6">Ketik nama makanan apapun — AI bakal estimasi macro-nya.</p>
                  )}

                  {picked && !aiLoading && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">{tab==="photo" ? "Gram (tebakan AI, edit kalo beda)" : "Berapa gram?"}</label>
                      <input type="number" placeholder="cth: 200" value={grams}
                        onChange={e=>setGrams(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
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
                      className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500">Gram</label>
                    <input type="number" placeholder="200" value={grams} onChange={e=>setGrams(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[{l:"Kalori (kcal)",k:"cal"},{l:"Protein (g)",k:"p"},{l:"Karbo (g)",k:"c"},{l:"Lemak (g)",k:"f"}].map(({l,k})=>(
                      <div key={k}>
                        <label className="text-xs text-gray-500">{l}</label>
                        <input type="number" value={manual[k]} onChange={e=>setManual({...manual,[k]:e.target.value})}
                          className="w-full mt-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 pb-4 pt-2 border-t border-gray-100 shrink-0">
              <button onClick={addFood}
                disabled={tab==="manual" ? (!manual.name||!manual.cal) : (!picked||!grams||aiLoading)}
                className="w-full py-3 bg-emerald-500 text-white font-semibold rounded-xl hover:bg-emerald-600 transition text-sm disabled:opacity-40 disabled:cursor-not-allowed">
                Tambahkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
