import { useState, useEffect, useMemo } from "react";

// ─────────────────────────────────────────────────────────────────────────────
//  PAIR METADATA
//  pip  = 1 full pip  |  pt = 1 point (pip ÷ 10 on MT5)
//  lot  = contract units  |  dp = price decimal places
// ─────────────────────────────────────────────────────────────────────────────
const PM = {
  "EUR/USD": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"USD", dp:5 },
  "GBP/USD": { pip:0.0001, pt:0.00001, lot:100000, base:"GBP", quote:"USD", dp:5 },
  "AUD/USD": { pip:0.0001, pt:0.00001, lot:100000, base:"AUD", quote:"USD", dp:5 },
  "NZD/USD": { pip:0.0001, pt:0.00001, lot:100000, base:"NZD", quote:"USD", dp:5 },
  "USD/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"USD", quote:"JPY", dp:3 },
  "USD/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"USD", quote:"CHF", dp:5 },
  "USD/CAD": { pip:0.0001, pt:0.00001, lot:100000, base:"USD", quote:"CAD", dp:5 },
  "EUR/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"EUR", quote:"JPY", dp:3 },
  "GBP/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"GBP", quote:"JPY", dp:3 },
  "AUD/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"AUD", quote:"JPY", dp:3 },
  "NZD/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"NZD", quote:"JPY", dp:3 },
  "CAD/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"CAD", quote:"JPY", dp:3 },
  "CHF/JPY": { pip:0.01,   pt:0.001,   lot:100000, base:"CHF", quote:"JPY", dp:3 },
  "EUR/GBP": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"GBP", dp:5 },
  "EUR/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"CHF", dp:5 },
  "EUR/CAD": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"CAD", dp:5 },
  "EUR/AUD": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"AUD", dp:5 },
  "EUR/NZD": { pip:0.0001, pt:0.00001, lot:100000, base:"EUR", quote:"NZD", dp:5 },
  "GBP/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"GBP", quote:"CHF", dp:5 },
  "GBP/CAD": { pip:0.0001, pt:0.00001, lot:100000, base:"GBP", quote:"CAD", dp:5 },
  "GBP/AUD": { pip:0.0001, pt:0.00001, lot:100000, base:"GBP", quote:"AUD", dp:5 },
  "GBP/NZD": { pip:0.0001, pt:0.00001, lot:100000, base:"GBP", quote:"NZD", dp:5 },
  "AUD/CAD": { pip:0.0001, pt:0.00001, lot:100000, base:"AUD", quote:"CAD", dp:5 },
  "AUD/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"AUD", quote:"CHF", dp:5 },
  "AUD/NZD": { pip:0.0001, pt:0.00001, lot:100000, base:"AUD", quote:"NZD", dp:5 },
  "NZD/CAD": { pip:0.0001, pt:0.00001, lot:100000, base:"NZD", quote:"CAD", dp:5 },
  "NZD/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"NZD", quote:"CHF", dp:5 },
  "CAD/CHF": { pip:0.0001, pt:0.00001, lot:100000, base:"CAD", quote:"CHF", dp:5 },
  "XAU/USD": { pip:0.10, pt:0.01,  lot:100,  base:"XAU", quote:"USD", dp:2, comm:true, lbl:"Gold"     },
  "XAG/USD": { pip:0.01, pt:0.001, lot:5000, base:"XAG", quote:"USD", dp:3, comm:true, lbl:"Silver"   },
  "BTC/USD": { pip:1.00, pt:0.01,  lot:1,    base:"BTC", quote:"USD", dp:2, comm:true, lbl:"Bitcoin"  },
  "ETH/USD": { pip:0.10, pt:0.01,  lot:1,    base:"ETH", quote:"USD", dp:2, comm:true, lbl:"Ethereum" },
};

const GROUPS = [
  ["Majors",          ["EUR/USD","GBP/USD","AUD/USD","NZD/USD","USD/JPY","USD/CHF","USD/CAD"]],
  ["JPY Crosses",     ["EUR/JPY","GBP/JPY","AUD/JPY","NZD/JPY","CAD/JPY","CHF/JPY"]],
  ["EUR Crosses",     ["EUR/GBP","EUR/CHF","EUR/CAD","EUR/AUD","EUR/NZD"]],
  ["GBP Crosses",     ["GBP/CHF","GBP/CAD","GBP/AUD","GBP/NZD"]],
  ["Other Crosses",   ["AUD/CAD","AUD/CHF","AUD/NZD","NZD/CAD","NZD/CHF","CAD/CHF"]],
  ["Metals & Crypto", ["XAU/USD","XAG/USD","BTC/USD","ETH/USD"]],
];

const LEVS = [
  [50,"1:50"],[100,"1:100"],[200,"1:200"],[300,"1:300"],[400,"1:400"],
  [500,"1:500"],[1000,"1:1,000"],[2000,"1:2,000"],[Infinity,"1:Unlimited"],
];

// ─────────────────────────────────────────────────────────────────────────────
//  MATH HELPERS
// ─────────────────────────────────────────────────────────────────────────────
function getPipValueUSD(pair, rates) {
  const m = PM[pair];
  if (!m) return 10;
  const pv = m.lot * m.pip;
  if (m.quote === "USD") return pv;
  const r = rates && rates[m.quote];
  return r ? pv / r : pv;
}

function fmtPrice(price, dp) {
  if (price == null || isNaN(price)) return "—";
  return Number(price).toFixed(dp != null ? dp : 5);
}

function lotBreakdown(lots) {
  const s    = Math.max(0, lots).toFixed(2);
  const parts = s.split(".");
  const dec   = (parts[1] || "00").padEnd(2, "0");
  return { sL: parseInt(parts[0], 10), mL: parseInt(dec[0], 10), mcL: parseInt(dec[1], 10) };
}

function calculate(f, rates) {
  const m = PM[f.pair];
  if (!m || !f.balance || !f.riskPct || !f.tradeType || !f.entry || !f.slValue) return null;

  const bal  = parseFloat(f.balance);
  const risk = parseFloat(f.riskPct);
  const ent  = parseFloat(f.entry);
  const sl   = parseFloat(f.slValue);
  if ([bal, risk, ent, sl].some(function(v) { return isNaN(v) || v <= 0; })) return null;

  const pipVal     = getPipValueUSD(f.pair, rates);
  const dollarRisk = bal * risk / 100;
  const ppp        = Math.round(m.pip / m.pt);

  var slPips, slPoints, slPrice;
  if (f.slMode === "pips") {
    slPips   = sl;
    slPoints = sl * ppp;
    slPrice  = f.tradeType === "buy" ? ent - slPoints * m.pt : ent + slPoints * m.pt;
  } else {
    if (f.tradeType === "buy"  && sl >= ent) return { error: "SL must be below entry for BUY trades" };
    if (f.tradeType === "sell" && sl <= ent) return { error: "SL must be above entry for SELL trades" };
    slPoints = Math.round(Math.abs(ent - sl) / m.pt);
    slPips   = slPoints / ppp;
    slPrice  = sl;
  }
  if (slPips <= 0) return null;

  const lots     = dollarRisk / (slPips * pipVal);
  const bd       = lotBreakdown(lots);

  const tps = [f.tp1, f.tp2, f.tp3].map(function(tp) {
    if (!tp) return null;
    const t = parseFloat(tp);
    if (isNaN(t) || t <= 0) return null;
    if (f.tradeType === "buy"  && t <= ent) return null;
    if (f.tradeType === "sell" && t >= ent) return null;
    const tpPts  = Math.round(Math.abs(t - ent) / m.pt);
    const tpPips = tpPts / ppp;
    return { price: t, pips: tpPips, points: tpPts, rr: tpPips / slPips, profit: tpPips * pipVal * lots };
  });

  return {
    dollarRisk, pipVal, slPips, slPoints, slPrice, ppp, lots,
    sL: bd.sL, mL: bd.mL, mcL: bd.mcL,
    tps,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  DESIGN TOKENS  &  STYLE HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  bg:    "#08101e",
  bg2:   "#0c1528",
  card:  "#0e1830",
  dark:  "#060e1c",
  bdr:   "#1c3050",
  bdr2:  "#24406a",
  buy:   "#0dcc88",
  sell:  "#ff3f5e",
  amber: "#f5a623",
  cyan:  "#18c8e8",
  text:  "#bdd3e8",
  muted: "#445e7a",
  bright:"#ecf5ff",
};

const MF   = "'Montserrat', Arial, sans-serif";
const MONO = "'Inconsolata', 'Courier New', monospace";

const f2 = function(n) {
  return (n != null ? n : 0).toLocaleString("en-US", { minimumFractionDigits:2, maximumFractionDigits:2 });
};
const f0 = function(n) {
  return (n != null ? n : 0).toLocaleString("en-US", { maximumFractionDigits:0 });
};

const ARROW = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23445e7a'/%3E%3C/svg%3E\")";

const sCard = {
  background: C.card, border: "1px solid " + C.bdr,
  borderRadius: 10, padding: "14px 16px", marginBottom: 12,
};
const sInp = {
  width: "100%", background: C.dark, border: "1.5px solid " + C.bdr,
  borderRadius: 7, padding: "10px 13px", color: C.text,
  fontFamily: MF, fontSize: 13, fontWeight: 500, outline: "none",
  boxSizing: "border-box", WebkitAppearance: "none", MozAppearance: "textfield",
};
const sSel = Object.assign({}, sInp, {
  cursor: "pointer", paddingRight: 32,
  backgroundImage: ARROW, backgroundRepeat: "no-repeat",
  backgroundPosition: "right 12px center",
});
const sLbl = {
  display: "block", fontFamily: MF, fontSize: 9, fontWeight: 700,
  letterSpacing: "0.12em", textTransform: "uppercase", color: C.muted, marginBottom: 5,
};

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function LotSizeCalculator() {

  const [form, setForm] = useState({
    balance:   "",
    riskPct:   "1",
    pair:      "XAU/USD",  // default pair
    leverage:  1000,        // default leverage
    tradeType: "",
    entry:     "",
    slMode:    "pips",
    slValue:   "",
    tp1: "", tp2: "", tp3: "",
  });

  const [rates, setRates] = useState(null);
  const [rStat, setRStat] = useState("loading");

  useEffect(function() {
    fetch("https://api.frankfurter.app/latest?from=USD")
      .then(function(r) { return r.json(); })
      .then(function(d) { setRates(d.rates); setRStat("live"); })
      .catch(function()  { setRStat("error"); });
  }, []);

  function set(k, v) { setForm(function(prev) { return Object.assign({}, prev, { [k]: v }); }); }

  const res    = useMemo(function() { return calculate(form, rates); }, [form, rates]);
  const m      = PM[form.pair];
  const tpCol  = [C.buy, C.amber, C.cyan];
  const isBuy  = form.tradeType === "buy";
  const dirCol = form.tradeType ? (isBuy ? C.buy : C.sell) : C.muted;
  const dolPrev = parseFloat(form.balance) * parseFloat(form.riskPct) / 100;

  function onFocus(e) { e.target.style.borderColor = C.cyan; }
  function onBlur(e)  { e.target.style.borderColor = C.bdr;  }

  // ── RENDER ──────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight:"100vh", background:C.bg, color:C.text, fontFamily:MF }}>

      <style>{
        "@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Inconsolata:wght@400;600;700&display=swap');" +
        "*{box-sizing:border-box;margin:0;padding:0}" +
        "input::placeholder{color:" + C.muted + ";opacity:1}" +
        "select option{background:" + C.bg2 + ";color:" + C.text + "}" +
        /* remove number spinners — cross-browser */
        "input[type=number]::-webkit-outer-spin-button," +
        "input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}" +
        "input[type=number]{-moz-appearance:textfield}" +
        /* range slider */
        "input[type=range]{width:100%;cursor:pointer;accent-color:" + C.amber + ";" +
          "-webkit-appearance:auto}" + /* keep native look on all browsers */
        /* scrollbar */
        "::-webkit-scrollbar{width:4px}" +
        "::-webkit-scrollbar-thumb{background:" + C.bdr2 + ";border-radius:2px}" +
        /* layout classes */
        ".lsc-wrap{display:grid;gap:12px;" +
          "grid-template-columns:minmax(0,1fr) minmax(0,1fr);" +
          "padding:12px 12px 28px;max-width:1140px;margin:0 auto}" +
        ".lsc-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}" +
        ".lsc-tp{display:flex;flex-wrap:wrap;gap:8px}" +
        "@media screen and (max-width:768px){" +
          ".lsc-wrap{grid-template-columns:1fr;padding:10px 10px 24px}" +
        "}" +
        "@media screen and (max-width:480px){" +
          ".lsc-2{grid-template-columns:1fr}" +
          ".lsc-tp{flex-direction:column}" +
        "}" +
        "@media screen and (max-width:360px){" +
          ".lsc-wrap{padding:8px 8px 20px}" +
        "}"
      }</style>

      <div className="lsc-wrap">

        {/* ═══════════════════════════════════
            LEFT  —  INPUTS
        ═══════════════════════════════════ */}
        <div>

          {/* 1 · Balance + Risk */}
          <div style={sCard}>
            <div className="lsc-2">
              <div>
                <label style={sLbl}>Account Balance (USD)</label>
                <input style={sInp} type="number" placeholder="10000" min="0"
                  value={form.balance}
                  onChange={function(e){ set("balance", e.target.value); }}
                  onFocus={onFocus} onBlur={onBlur} />
              </div>
              <div>
                <label style={sLbl}>Risk Per Trade</label>
                {/* type="text" inputMode="decimal" — no spinners in any browser or iframe */}
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                  <input type="range" min="0.1" max="50" step="0.1"
                    value={form.riskPct}
                    onChange={function(e){ set("riskPct", e.target.value); }}
                    style={{ flex:1 }} />
                  <div style={{ display:"flex", alignItems:"center", flexShrink:0,
                    background:C.dark, border:"1.5px solid " + C.bdr, borderRadius:7, overflow:"hidden" }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={form.riskPct}
                      onChange={function(e){
                        var v = e.target.value;
                        if (v === "" || /^(\d{0,2}\.?\d{0,1})$/.test(v)) set("riskPct", v);
                      }}
                      onBlur={function(e){
                        var v = parseFloat(e.target.value);
                        if (isNaN(v) || v < 0.1) set("riskPct", "0.1");
                        else if (v > 50)         set("riskPct", "50");
                        else                     set("riskPct", String(parseFloat(v.toFixed(1))));
                      }}
                      style={{ width:50, padding:"8px 2px 8px 8px",
                        background:"transparent", border:"none", outline:"none",
                        fontFamily:MONO, fontSize:13, fontWeight:700,
                        color:C.amber, textAlign:"right", boxSizing:"border-box" }} />
                    <span style={{ paddingRight:6, fontFamily:MONO, fontSize:13,
                      fontWeight:700, color:C.amber,
                      userSelect:"none", pointerEvents:"none" }}>%</span>
                  </div>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:9, color:C.bright }}>
                  <span>0.1% min</span><span>50% max</span>
                </div>
              </div>
            </div>
            {form.balance && !isNaN(dolPrev) && dolPrev > 0 && (
              <div style={{ marginTop:10, padding:"7px 12px", background:C.dark,
                borderRadius:6, border:"1px solid " + C.bdr,
                display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontFamily:MF, fontSize:9.5, fontWeight:600, color:C.muted, letterSpacing:"0.08em" }}>
                  DOLLAR RISK AT {form.riskPct}%
                </span>
                <span style={{ fontFamily:MONO, fontSize:15, fontWeight:700, color:C.sell }}>
                  -${f2(dolPrev)}
                </span>
              </div>
            )}
          </div>

          {/* 2 · Pair + Leverage */}
          <div style={sCard}>
            <div className="lsc-2">
              <div>
                <label style={sLbl}>Currency Pair</label>
                <select style={sSel} value={form.pair}
                  onChange={function(e){ set("pair", e.target.value); }}>
                  {GROUPS.map(function(g) {
                    return (
                      <optgroup key={g[0]} label={"─ " + g[0]}>
                        {g[1].map(function(p) {
                          return (
                            <option key={p} value={p}>
                              {p}{PM[p] && PM[p].lbl ? " (" + PM[p].lbl + ")" : ""}
                            </option>
                          );
                        })}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
              <div>
                <label style={sLbl}>Leverage</label>
                <select style={sSel}
                  value={form.leverage === Infinity ? "Infinity" : String(form.leverage)}
                  onChange={function(e) {
                    set("leverage", e.target.value === "Infinity" ? Infinity : Number(e.target.value));
                  }}>
                  {LEVS.map(function(lv) {
                    return (
                      <option key={lv[1]} value={lv[0] === Infinity ? "Infinity" : String(lv[0])}>
                        {lv[1]}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
            {m && (
              <div style={{ marginTop:10, display:"flex", flexWrap:"wrap", gap:"4px 14px",
                padding:"7px 12px", background:C.dark, borderRadius:6, border:"1px solid " + C.bdr }}>
                {[
                  ["PIP",    m.pip],
                  ["POINT",  m.pt],
                  ["×PTS",   Math.round(m.pip / m.pt) + "/pip"],
                  ["LOT",    m.lot.toLocaleString() + "u"],
                  ...(res && !res.error ? [["PIP VAL", "$" + f2(res.pipVal) + "/lot"]] : []),
                ].map(function(item) {
                  return (
                    <div key={item[0]}>
                      <span style={{ fontFamily:MF, fontSize:8.5, color:C.muted }}>{item[0]}: </span>
                      <span style={{ fontFamily:MONO, fontSize:11, fontWeight:700,
                        color: item[0] === "PIP VAL" ? C.cyan : C.text }}>{item[1]}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3 · Trade Direction */}
          <div style={sCard}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
              <span style={sLbl}>Trade Direction</span>
              {!form.tradeType && (
                <span style={{ fontFamily:MF, fontSize:9.5, fontWeight:700, color:C.sell, letterSpacing:"0.06em" }}>
                  ⚠ REQUIRED
                </span>
              )}
            </div>
            <div className="lsc-2">
              {["buy","sell"].map(function(t) {
                const active = form.tradeType === t;
                const col    = t === "buy" ? C.buy : C.sell;
                return (
                  <button key={t}
                    onClick={function(){ set("tradeType", active ? "" : t); }}
                    style={{
                      padding:"13px 8px", borderRadius:7,
                      border:"2px solid " + (active ? col : C.bdr),
                      background: active ? col + "1a" : "transparent",
                      color: active ? col : C.muted,
                      fontFamily:MF, fontSize:12, fontWeight:800,
                      letterSpacing:"0.1em", textTransform:"uppercase",
                      cursor:"pointer", WebkitAppearance:"none", MozAppearance:"none",
                      transition:"border-color .15s, background .15s, color .15s",
                    }}>
                    {t === "buy" ? "▲ BUY / LONG" : "▼ SELL / SHORT"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 · Entry + Stop Loss */}
          <div style={sCard}>
            <div style={{ marginBottom:14 }}>
              <label style={sLbl}>Entry Price</label>
              <input style={sInp} type="number"
                step={m ? m.pip : 0.0001}
                placeholder={
                  m && m.comm
                    ? (form.pair === "BTC/USD" ? "95000.00" : form.pair === "XAU/USD" ? "3200.00" : "32.00")
                    : "1.0800"
                }
                value={form.entry}
                onChange={function(e){ set("entry", e.target.value); }}
                onFocus={onFocus} onBlur={onBlur} />
            </div>
            <div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:7 }}>
                <span style={sLbl}>Stop Loss</span>
                <div style={{ display:"flex", background:C.dark, border:"1px solid " + C.bdr,
                  borderRadius:20, padding:2 }}>
                  {[["pips","IN PIPS"],["exit","EXIT PRICE"]].map(function(item) {
                    const active = form.slMode === item[0];
                    return (
                      <button key={item[0]}
                        onClick={function(){ set("slMode", item[0]); }}
                        style={{
                          padding:"3px 11px", borderRadius:16, border:"none",
                          cursor:"pointer", fontFamily:MF, fontSize:9.5, fontWeight:700,
                          letterSpacing:"0.06em",
                          background: active ? C.cyan : "transparent",
                          color:      active ? "#000" : C.muted,
                          WebkitAppearance:"none", MozAppearance:"none",
                          transition:"background .12s, color .12s",
                        }}>{item[1]}</button>
                    );
                  })}
                </div>
              </div>
              <input style={sInp} type="number" min="0"
                step={form.slMode === "pips" ? 1 : m ? m.pip : 0.0001}
                placeholder={
                  form.slMode === "pips" ? "e.g. 50"
                    : m && m.comm ? "e.g. 3180.00" : "e.g. 1.0750"
                }
                value={form.slValue}
                onChange={function(e){ set("slValue", e.target.value); }}
                onFocus={onFocus} onBlur={onBlur} />
              {res && res.error && (
                <div style={{ fontFamily:MF, fontSize:11, fontWeight:600, color:C.sell, marginTop:6 }}>
                  ⚠ {res.error}
                </div>
              )}
            </div>
          </div>

          {/* 5 · Take Profit Levels */}
          <div style={sCard}>
            <span style={sLbl}>
              Take Profit Levels
              <span style={{ textTransform:"none", fontWeight:400, letterSpacing:0, color:C.muted }}> (optional)</span>
            </span>
            <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:4 }}>
              {[["tp1","TP 1"],["tp2","TP 2"],["tp3","TP 3"]].map(function(item, i) {
                return (
                  <div key={item[0]} style={{ display:"grid", gridTemplateColumns:"56px 1fr", gap:8, alignItems:"center" }}>
                    <div style={{
                      textAlign:"center", padding:"9px 4px", borderRadius:6,
                      background: tpCol[i] + "0e", border:"1px solid " + tpCol[i] + "40",
                      fontFamily:MF, fontSize:11, fontWeight:800, letterSpacing:"0.06em", color:tpCol[i],
                    }}>{item[1]}</div>
                    <input style={sInp} type="number"
                      step={m ? m.pip : 0.0001}
                      placeholder={item[1] + " price"}
                      value={form[item[0]]}
                      onChange={function(e){ set(item[0], e.target.value); }}
                      onFocus={function(e){ e.target.style.borderColor = tpCol[i]; }}
                      onBlur={onBlur} />
                  </div>
                );
              })}
            </div>
          </div>

        </div>{/* /left panel */}

        {/* ═══════════════════════════════════
            RIGHT  —  RESULTS
        ═══════════════════════════════════ */}
        <div>

          {/* empty / error state */}
          {(!res || res.error) ? (
            <div style={Object.assign({}, sCard, {
              minHeight: 200, display:"flex", flexDirection:"column",
              alignItems:"center", justifyContent:"center", gap:10, padding:36 })}>
              {res && res.error ? (
                <div style={{ fontFamily:MF, color:C.sell, fontSize:12, fontWeight:700,
                  textAlign:"center", letterSpacing:"0.04em" }}>⚠ {res.error}</div>
              ) : (
                <>
                  <div style={{ fontSize:32, opacity:0.07, color:C.text, letterSpacing:4 }}>◈◈◈</div>
                  <div style={{ fontFamily:MF, fontSize:10, fontWeight:600, color:C.muted,
                    letterSpacing:"0.12em", textAlign:"center", lineHeight:1.9 }}>
                    {!form.tradeType
                      ? "SELECT BUY OR SELL TO CONTINUE"
                      : (!form.entry || !form.slValue)
                        ? "FILL REQUIRED FIELDS TO CALCULATE"
                        : "WAITING FOR VALID INPUT"}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>

              {/* ── MAIN RESULT CARD ── */}
              <div style={Object.assign({}, sCard, {
                marginBottom:12, position:"relative", overflow:"hidden",
                border:"1px solid " + dirCol + "50",
                background:"linear-gradient(135deg," + C.card + " 0%,#101e3c 100%)",
              })}>

                {/* direction / pair badge */}
                <div style={{ fontFamily:MF, fontSize:9.5, fontWeight:800, letterSpacing:"0.16em",
                  color:dirCol, marginBottom:5 }}>
                  {isBuy ? "▲ BUY" : "▼ SELL"} · {form.pair}
                  {m && m.lbl ? " (" + m.lbl + ")" : ""}
                  {" · "}{form.leverage === Infinity ? "1:Unlimited" : "1:" + form.leverage}
                </div>

                {/* big lot number */}
                <div style={{ display:"flex", alignItems:"baseline", gap:8, marginBottom:10 }}>
                  <span style={{ fontFamily:MONO, fontWeight:800, fontSize:58, color:dirCol, lineHeight:1 }}>
                    {res.lots.toFixed(2)}
                  </span>
                  <span style={{ fontFamily:MF, fontSize:14, fontWeight:800, color:C.muted, letterSpacing:"0.1em" }}>
                    STANDARD LOTS
                  </span>
                </div>

                {/* ── TRADE SUMMARY ── */}
                <div style={{ background:C.dark, borderRadius:8,
                  border:"1px solid " + dirCol + "35", padding:"10px 14px", marginBottom:12 }}>

                  <div style={{ fontFamily:MF, fontSize:9, fontWeight:800, letterSpacing:"0.16em",
                    color:C.amber, marginBottom:8 }}>◈ TRADE SUMMARY</div>

                  {/* INSTRUMENT — custom row */}
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                    padding:"7px 0", borderBottom:"1px solid " + C.bdr, gap:8 }}>
                    <span style={{ fontFamily:MF, fontSize:9, fontWeight:800, flexShrink:0,
                      color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase" }}>INSTRUMENT</span>
                    <span style={{ display:"flex", gap:6, alignItems:"center",
                      flexWrap:"wrap", justifyContent:"flex-end" }}>
                      <span style={{ fontFamily:MF, color:C.bright, fontWeight:800, fontSize:15 }}>{form.pair}</span>
                      {m && m.lbl &&
                        <span style={{ fontFamily:MF, color:C.muted, fontWeight:600, fontSize:13 }}>({m.lbl})</span>}
                      <span style={{ fontFamily:MF, color:dirCol, fontWeight:800, fontSize:14,
                        background:dirCol + "20", padding:"1px 9px", borderRadius:4 }}>
                        {form.tradeType ? form.tradeType.toUpperCase() : ""}
                      </span>
                    </span>
                  </div>

                  {/* data rows */}
                  {[
                    { label:"ENTRY PRICE",  main: String(form.entry),                      col: C.bright },
                    { label:"SL PRICE",     main: fmtPrice(res.slPrice, m.dp),             col: C.sell,
                                            sub:  res.slPips.toFixed(1) + " pips · " + res.slPoints + " pts (MT5)" },
                    { label:"SL DISTANCE",  main: res.slPips.toFixed(1) + " pips",         col: C.amber,
                                            sub:  res.slPoints + " points (MT5)" },
                    { label:"RISK $",       main: "$" + f2(res.dollarRisk),                col: C.sell,
                                            sub:  form.riskPct + "% of balance" },
                    { label:"UNITS",        main: f0(res.lots * m.lot) + " " + m.base,     col: C.text,
                                            sub:  res.lots.toFixed(4) + " lots" },
                    { label:"PIP VALUE",    main: "$" + f2(res.pipVal) + "/lot",           col: C.bright },
                    { label:"LEVERAGE",     main: form.leverage === Infinity ? "1:∞" : "1:" + form.leverage, col: C.text },
                  ].map(function(row) {
                    return (
                      <div key={row.label} style={{ display:"flex", justifyContent:"space-between",
                        alignItems:"center", padding:"7px 0", borderBottom:"1px solid " + C.bdr, gap:8 }}>
                        <span style={{ fontFamily:MF, fontSize:9, fontWeight:800, flexShrink:0,
                          color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase" }}>
                          {row.label}
                        </span>
                        <span style={{ textAlign:"right", minWidth:140 }}>
                          <span style={{ fontFamily:MONO, color:row.col, fontWeight:800,
                            fontSize:18, display:"block", textAlign:"right" }}>
                            {row.main}
                          </span>
                          {row.sub &&
                            <span style={{ fontFamily:MF, color:C.muted, fontWeight:600,
                              fontSize:9, display:"block", textAlign:"right" }}>
                              {row.sub}
                            </span>}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* lot breakdown — secondary reference */}
                <div style={{ display:"flex", alignItems:"center", gap:10,
                  padding:"7px 12px", background:C.dark, borderRadius:7,
                  border:"1px solid " + C.bdr, opacity:0.75 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:MF, fontSize:8, fontWeight:700, color:C.muted, marginBottom:2 }}>STANDARD</div>
                    <div style={{ fontFamily:MONO, fontSize:16, fontWeight:700, color:dirCol }}>
                      {res.sL}.{String(res.mL)}{String(res.mcL)}
                    </div>
                  </div>
                  <div style={{ width:1, height:30, background:C.bdr }} />
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:MF, fontSize:8, fontWeight:700, color:C.muted, marginBottom:2 }}>MINI · MICRO</div>
                    <div style={{ fontFamily:MONO, fontSize:12, color:C.muted }}>{res.mL} · {res.mcL}</div>
                  </div>
                </div>

              </div>{/* /main result card */}

              {/* ── RISK / REWARD ANALYSIS — shown first when TPs are entered ── */}
              {res.tps.some(function(t){ return !!t; }) && (
                <div style={sCard}>
                  <div style={{ fontFamily:MF, fontSize:9, fontWeight:800, letterSpacing:"0.14em",
                    color:C.cyan, marginBottom:9 }}>◈ RISK / REWARD ANALYSIS</div>
                  {res.tps.map(function(tp, i) {
                    if (!tp) return null;
                    return (
                      <div key={i} style={{ marginBottom: i < 2 ? 8 : 0, padding:"10px 12px", borderRadius:7,
                        background: tpCol[i] + "0c", border:"1px solid " + tpCol[i] + "35" }}>
                        <div style={{ display:"flex", justifyContent:"space-between",
                          alignItems:"center", marginBottom:8 }}>
                          <span style={{ fontFamily:MF, fontSize:10, fontWeight:800,
                            letterSpacing:"0.1em", color:tpCol[i] }}>TAKE PROFIT {i + 1}</span>
                          <span style={{ fontFamily:MONO, fontSize:22, fontWeight:700, color:tpCol[i] }}>
                            1:{tp.rr.toFixed(2)}
                            <span style={{ fontFamily:MONO, fontSize:10, color:C.muted, fontWeight:400 }}> R</span>
                          </span>
                        </div>
                        <div className="lsc-tp">
                          {[
                            ["PRICE",            fmtPrice(tp.price, m.dp)],
                            ["PIPS",             tp.pips.toFixed(1)],
                            ["POINTS (MT5)",     String(tp.points)],
                            ["POTENTIAL PROFIT", "+" + "$" + f2(tp.profit)],
                          ].map(function(item) {
                            return (
                              <div key={item[0]} style={{ padding:"5px 10px", borderRadius:5,
                                background:C.dark, border:"1px solid " + C.bdr, flex:"0 0 auto" }}>
                                <div style={{ fontFamily:MF, fontSize:8, fontWeight:600,
                                  color:C.muted, marginBottom:2 }}>{item[0]}</div>
                                <div style={{ fontFamily:MONO, fontSize:12.5, fontWeight:700,
                                  color: item[0] === "POTENTIAL PROFIT" ? C.buy : C.text }}>{item[1]}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </>
          )}{/* /results */}

          {/* ── DISCLAIMER + RATES BADGE ── */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            flexWrap:"wrap", gap:8, padding:"8px 12px", borderRadius:7,
            background:C.dark, border:"1px solid " + C.bdr }}>
            <span style={{ fontFamily:MF, fontSize:8.5, fontWeight:500, color:C.muted,
              lineHeight:1.7, flex:1, minWidth:180 }}>
              FX rates: frankfurter.app · MT5 standard pip values · USD account ·
              Spread &amp; commission not included · Personal use only
            </span>
            <div style={{
              fontFamily:MF, fontSize:9, fontWeight:700, letterSpacing:"0.1em",
              padding:"3px 10px", borderRadius:20, border:"1px solid", whiteSpace:"nowrap",
              color:       rStat === "live" ? C.buy  : rStat === "error" ? C.sell  : C.muted,
              borderColor: rStat === "live" ? C.buy + "40" : rStat === "error" ? C.sell + "40" : C.bdr,
            }}>
              {rStat === "live" ? "● LIVE RATES" : rStat === "error" ? "◉ FALLBACK" : "○ LOADING"}
            </div>
          </div>

        </div>{/* /right panel */}
      </div>
    </div>
  );
}