// Pull the hooks and Recharts pieces off the globals the CDN scripts define,
// replacing the `import` lines from the original .jsx.
const {
  useMemo,
  useState
} = React;
const {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine
} = Recharts;

/*
  UK MORTGAGE AFFORDABILITY, 1970–2026
  Cost of an 80% LTV, 25-year repayment mortgage on the average UK house,
  expressed as a share of gross earnings — the wage-inflation adjustment.

  Built from exact published series (annual, 1970–2026):
   - House prices: Nationwide House Price Index, "UK house price since 1952"
     spreadsheet — All Houses (UK) average price, our annual = mean of the
     four quarterly figures (nationwide.co.uk/media/hpi).
   - Mortgage rate: Bank of England "A Millennium of Macroeconomic Data" v3.1,
     sheet M12 "Spliced variable mortgage rate" for 1970–1998, spliced to the
     Building Societies Association quoted-rate spreadsheet (2-year fixed, 75%
     LTV — the closest tier to our 80% loan) for 1999–2026. See notes re splice.
   - Earnings: mean average weekly earnings, whole economy, ALL employees.
     BoE Millennium sheet A1 "Average weekly earnings, £" for 1970–2016, chained
     at 2016 to ONS AWE total pay (series KAB9) for 2017–2026; ×52 for annual.
  2026 is a part-year (house price = 2 quarters; rate/earnings = months to date).
  See the assembled dataset in assembled_annual.csv.
*/

// year, avg house price £, mortgage rate %, mean gross annual earnings £ (all-employee AWE)
const RAW = [[1970, 4480, 8.5, 958], [1971, 5106, 8.42, 1073], [1972, 6960, 8.17, 1209], [1973, 9045, 9.88, 1384], [1974, 10078, 11.0, 1646], [1975, 10846, 11.0, 2123], [1976, 11866, 11.06, 2473], [1977, 12805, 10.73, 2719], [1978, 15261, 9.56, 3080], [1979, 19830, 12.29, 3595], [1980, 23288, 14.92, 4367], [1981, 23954, 13.67, 4969], [1982, 24851, 12.81, 5451], [1983, 27623, 10.72, 5923], [1984, 31076, 11.56, 6293], [1985, 34378, 13.21, 6853], [1986, 37627, 11.82, 7398], [1987, 43164, 11.51, 7984], [1988, 51405, 11.02, 8718], [1989, 61514, 13.75, 9554], [1990, 57683, 15.17, 10562], [1991, 54626, 12.79, 11384], [1992, 51815, 10.61, 12067], [1993, 51211, 8.06, 12427], [1994, 51633, 7.8, 12895], [1995, 51245, 8.25, 13316], [1996, 53394, 7.18, 13799], [1997, 59199, 7.48, 14408], [1998, 65201, 8.29, 15158], [1999, 71122, 6.06, 15852], [2000, 80366, 6.36, 16519], [2001, 88799, 5.49, 17368], [2002, 106407, 4.96, 17918], [2003, 127246, 4.37, 18495], [2004, 148658, 5.19, 19301], [2005, 156325, 4.82, 20202], [2006, 166470, 4.95, 21151], [2007, 181364, 5.84, 22182], [2008, 168973, 5.85, 22971], [2009, 156512, 4.24, 22954], [2010, 165483, 3.76, 23482], [2011, 165131, 3.34, 24033], [2012, 163628, 3.54, 24362], [2013, 168928, 2.68, 24648], [2014, 185620, 2.4, 24951], [2015, 193900, 1.92, 25558], [2016, 203771, 1.72, 26165], [2017, 209935, 1.46, 26747], [2018, 214163, 1.69, 27542], [2019, 215333, 1.59, 28495], [2020, 223050, 1.58, 28972], [2021, 243750, 1.45, 30720], [2022, 267388, 3.51, 32626], [2023, 259862, 5.31, 34904], [2024, 265240, 4.81, 36758], [2025, 272378, 4.29, 38505], [2026, 276857, 4.48, 39692]];
const INK = "#16233A",
  INK_SOFT = "#5B6B80",
  PAPER = "#F2F4F6";
const GRID = "#DCE2E8",
  STRESS = "#B24A3F";
const ACCENT = "#0E7C86",
  ACCENT2 = "#B27A18";
const gbp = n => "£" + Math.round(n).toLocaleString("en-GB");
const gbp0 = n => "£" + Math.round(n).toLocaleString("en-GB");
function payment(price, ratePct, ltv, termYears) {
  const loan = price * ltv;
  const r = ratePct / 100 / 12;
  const n = termYears * 12;
  if (r === 0) return loan / n;
  return loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
}

/*
  MIRAS — mortgage interest relief (abolished 6 April 2000). Relief was given on the
  interest on the first slice of the loan (the ceiling), at a rate equal to the
  borrower's marginal (basic) income-tax rate until 1990-91, then a declining
  statutory rate. Tables keyed to calendar year; changes took effect each April, so a
  calendar year is mapped to the tax year beginning that April. Assumes a single
  basic-rate taxpayer.

  Reconciled against primary sources (verified, not asserted):
   - Relief rate 1973–90 = basic rate of income tax; every value matches the IFS
     fiscal-facts basic-rate series exactly (1973-74 → 1990-91, 0 mismatches).
   - MIRAS statutory restriction & ceiling confirmed verbatim by House of Commons
     Library note SN01536: basic/25% from Apr-1991, 20% Apr-1994, 15% Apr-1995,
     10% Apr-1998, abolished Apr-2000; ceiling £25k (1974) → £30k (Apr-1983).
   - The relief formula reproduces the Inland Revenue's own worked examples to the
     penny: 15→10% on £30k @ 7¾% = £9.70/mo; losing 10% on £30k @ 5.5% = £13.75/mo.
   - 1970–72 predate the 1973 unified "basic rate" and the IFS series: relief taken at
     the standard rate (41.25%/38.75%) less 2/9 earned-income relief ≈ 32%/30% — a
     documented estimate, outside the verified range.
*/
const MIRAS_CEIL = y => y < 1974 ? Infinity : y < 1983 ? 25000 : 30000; // £ loan cap
const MIRAS_RATE = {
  1970: .32,
  1971: .30,
  1972: .30,
  1973: .30,
  1974: .33,
  1975: .35,
  1976: .35,
  1977: .34,
  1978: .33,
  1979: .30,
  1980: .30,
  1981: .30,
  1982: .30,
  1983: .30,
  1984: .30,
  1985: .30,
  1986: .29,
  1987: .27,
  1988: .25,
  1989: .25,
  1990: .25,
  1991: .25,
  1992: .25,
  1993: .25,
  1994: .20,
  1995: .15,
  1996: .15,
  1997: .15,
  1998: .10,
  1999: .10 // abolished from 2000
};
// Monthly relief on a newly-taken mortgage ≈ year-1 interest on the capped loan × relief rate.
function mirasRelief(loan, ratePct, year) {
  const rate = MIRAS_RATE[year] || 0;
  if (!rate) return 0;
  const capped = Math.min(loan, MIRAS_CEIL(year));
  return rate * (ratePct / 100) * capped / 12;
}
function App() {
  const term = 25; // fixed 25-year term
  const [active, setActive] = useState(null); // hovered index
  const [netMode, setNetMode] = useState(true); // default net of MIRAS; false = gross
  const LTV = 0.8;
  const data = useMemo(() => RAW.map(([year, price, rate, earn]) => {
    const loan = price * LTV;
    const gross = payment(price, rate, LTV, term);
    const relief = mirasRelief(loan, rate, year);
    const net = gross - relief;
    const incomeM = earn / 12;
    const pay = netMode ? net : gross;
    const deposit = price * (1 - LTV); // the 20% the mortgage doesn't cover
    return {
      year,
      price,
      rate,
      earn,
      grossPay: gross,
      relief,
      netPay: net,
      monthly: pay,
      share: pay / incomeM * 100,
      deposit,
      depositMonths: deposit / incomeM // months of gross pay to save the deposit
    };
  }), [netMode]);
  const avg = useMemo(() => data.reduce((s, d) => s + d.share, 0) / data.length, [data]);
  const avgDep = useMemo(() => data.reduce((s, d) => s + d.depositMonths, 0) / data.length, [data]);
  const cur = active != null ? data[active] : data[data.length - 1];
  const accent = ACCENT;
  const seg = (val, set, opts) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "inline-flex",
      background: "#E7ECF1",
      borderRadius: 8,
      padding: 3
    }
  }, opts.map(o => {
    const on = val === o.v;
    return /*#__PURE__*/React.createElement("button", {
      key: String(o.v),
      onClick: () => set(o.v),
      style: {
        border: "none",
        cursor: "pointer",
        padding: "6px 12px",
        borderRadius: 6,
        font: "600 12px/1 'Space Grotesk', system-ui, sans-serif",
        letterSpacing: ".02em",
        color: on ? "#fff" : INK_SOFT,
        background: on ? accent : "transparent",
        transition: "background .15s, color .15s"
      }
    }, o.l);
  }));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: PAPER,
      color: INK,
      padding: "28px 26px 22px",
      fontFamily: "'Inter', system-ui, sans-serif",
      borderRadius: 14,
      maxWidth: 940,
      margin: "0 auto"
    }
  }, /*#__PURE__*/React.createElement("style", null, `
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap');
        .tnum{font-variant-numeric:tabular-nums}
      `), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 16,
      justifyContent: "space-between",
      alignItems: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      font: "600 11px/1 'Space Grotesk',sans-serif",
      letterSpacing: ".18em",
      textTransform: "uppercase",
      color: accent
    }
  }, "The cost of buying in \xB7 1970\u20132026"), /*#__PURE__*/React.createElement("h1", {
    style: {
      font: "700 27px/1.1 'Space Grotesk',sans-serif",
      margin: "9px 0 0",
      letterSpacing: "-.01em"
    }
  }, "UK mortgage affordability"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "8px 0 0",
      maxWidth: 520,
      fontSize: 13.5,
      lineHeight: 1.5,
      color: INK_SOFT
    }
  }, "Monthly repayment on an ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "80% mortgage"), " for the average UK house, over a ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, term, "-year"), " term, shown as a share of", " ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "one"), " average gross pay", netMode && /*#__PURE__*/React.createElement("span", null, ", ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "net of MIRAS"), " relief pre-2000"), ".")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 8,
      alignItems: "flex-end"
    }
  }, seg(netMode, setNetMode, [{
    v: false,
    l: "Gross"
  }, {
    v: true,
    l: "Net of MIRAS"
  }]), /*#__PURE__*/React.createElement("span", {
    style: {
      font: "500 10px 'Space Grotesk',sans-serif",
      color: INK_SOFT
    }
  }, "payments before / after mortgage-interest relief"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: "0 30px",
      alignItems: "baseline",
      margin: "18px 0 6px",
      padding: "13px 16px",
      background: "#fff",
      border: `1px solid ${GRID}`,
      borderRadius: 10
    }
  }, /*#__PURE__*/React.createElement(Stat, {
    label: "Year",
    value: cur.year,
    big: true,
    accent: accent
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "Avg house price",
    value: gbp0(cur.price)
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "Mortgage rate",
    value: cur.rate.toFixed(1) + "%"
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "Salary",
    value: gbp0(cur.earn)
  }), /*#__PURE__*/React.createElement(Stat, {
    label: netMode && cur.relief > 0 ? "Payment (net)" : "Monthly payment",
    value: gbp(cur.monthly)
  }), netMode && cur.relief > 0 && /*#__PURE__*/React.createElement(Stat, {
    label: "MIRAS relief",
    value: "−" + gbp(cur.relief)
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "Share of pay",
    value: cur.share.toFixed(0) + "%",
    big: true,
    accent: accent
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "20% deposit",
    value: gbp0(cur.deposit)
  }), /*#__PURE__*/React.createElement(Stat, {
    label: "Deposit in months' pay",
    value: cur.depositMonths.toFixed(0),
    big: true,
    accent: ACCENT2
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 360,
      margin: "6px -6px 0"
    }
  }, /*#__PURE__*/React.createElement(ResponsiveContainer, null, /*#__PURE__*/React.createElement(ComposedChart, {
    data: data,
    margin: {
      top: 14,
      right: 14,
      bottom: 4,
      left: -6
    },
    onMouseMove: s => s && s.activeTooltipIndex != null && setActive(s.activeTooltipIndex),
    onMouseLeave: () => setActive(null)
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "fill",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0%",
    stopColor: accent,
    stopOpacity: 0.26
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "100%",
    stopColor: accent,
    stopOpacity: 0.02
  }))), /*#__PURE__*/React.createElement(ReferenceArea, {
    y1: 40,
    y2: 80,
    fill: STRESS,
    fillOpacity: 0.06,
    ifOverflow: "hidden"
  }), /*#__PURE__*/React.createElement(ReferenceLine, {
    y: 40,
    stroke: STRESS,
    strokeDasharray: "2 4",
    strokeOpacity: 0.5,
    label: {
      value: "strain ≥ 40%",
      position: "insideTopRight",
      fill: STRESS,
      fontSize: 10,
      fontFamily: "'Space Grotesk',sans-serif"
    }
  }), /*#__PURE__*/React.createElement(CartesianGrid, {
    stroke: GRID,
    vertical: false
  }), /*#__PURE__*/React.createElement(XAxis, {
    dataKey: "year",
    tick: {
      fill: INK_SOFT,
      fontSize: 11,
      fontFamily: "'Space Grotesk',sans-serif"
    },
    tickLine: false,
    axisLine: {
      stroke: GRID
    },
    ticks: [1970, 1980, 1990, 2000, 2010, 2020, 2026]
  }), /*#__PURE__*/React.createElement(YAxis, {
    tick: {
      fill: INK_SOFT,
      fontSize: 11,
      fontFamily: "'Space Grotesk',sans-serif"
    },
    tickLine: false,
    axisLine: false,
    width: 44,
    allowDataOverflow: true,
    tickFormatter: v => v + "%",
    domain: [0, 80],
    ticks: [0, 20, 40, 60, 80]
  }), /*#__PURE__*/React.createElement(ReferenceLine, {
    y: avg,
    stroke: INK_SOFT,
    strokeDasharray: "5 4",
    strokeOpacity: 0.55,
    label: {
      value: `55-yr avg ${avg.toFixed(0)}%`,
      position: "insideBottomRight",
      fill: INK_SOFT,
      fontSize: 10,
      fontFamily: "'Space Grotesk',sans-serif"
    }
  }), /*#__PURE__*/React.createElement(Area, {
    type: "monotone",
    dataKey: "share",
    stroke: "none",
    fill: "url(#fill)"
  }), /*#__PURE__*/React.createElement(Line, {
    type: "monotone",
    dataKey: "share",
    stroke: accent,
    strokeWidth: 2.4,
    dot: false,
    activeDot: {
      r: 4.5,
      fill: accent,
      stroke: "#fff",
      strokeWidth: 2
    }
  }), /*#__PURE__*/React.createElement(Tooltip, {
    cursor: {
      stroke: accent,
      strokeOpacity: 0.35
    },
    content: /*#__PURE__*/React.createElement(Card, {
      accent: accent,
      netMode: netMode
    })
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "24px 0 0"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: "600 11px/1 'Space Grotesk',sans-serif",
      letterSpacing: ".18em",
      textTransform: "uppercase",
      color: ACCENT2
    }
  }, "The deposit hurdle \xB7 months of pay"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "7px 0 0",
      maxWidth: 560,
      fontSize: 13,
      lineHeight: 1.45,
      color: INK_SOFT
    }
  }, "Months of ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "gross pay"), " needed to save the ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "20% deposit"), " the mortgage above assumes \u2014 the up-front hurdle, before any borrowing. It depends only on price and pay, so interest rates and MIRAS don't touch it.")), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 300,
      margin: "8px -6px 0"
    }
  }, /*#__PURE__*/React.createElement(ResponsiveContainer, null, /*#__PURE__*/React.createElement(ComposedChart, {
    data: data,
    margin: {
      top: 14,
      right: 14,
      bottom: 4,
      left: -6
    },
    onMouseMove: s => s && s.activeTooltipIndex != null && setActive(s.activeTooltipIndex),
    onMouseLeave: () => setActive(null)
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "fill2",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0%",
    stopColor: ACCENT2,
    stopOpacity: 0.24
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "100%",
    stopColor: ACCENT2,
    stopOpacity: 0.02
  }))), /*#__PURE__*/React.createElement(ReferenceLine, {
    y: 12,
    stroke: INK_SOFT,
    strokeDasharray: "2 4",
    strokeOpacity: 0.45,
    label: {
      value: "1 year's pay",
      position: "insideTopRight",
      fill: INK_SOFT,
      fontSize: 10,
      fontFamily: "'Space Grotesk',sans-serif"
    }
  }), /*#__PURE__*/React.createElement(CartesianGrid, {
    stroke: GRID,
    vertical: false
  }), /*#__PURE__*/React.createElement(XAxis, {
    dataKey: "year",
    tick: {
      fill: INK_SOFT,
      fontSize: 11,
      fontFamily: "'Space Grotesk',sans-serif"
    },
    tickLine: false,
    axisLine: {
      stroke: GRID
    },
    ticks: [1970, 1980, 1990, 2000, 2010, 2020, 2026]
  }), /*#__PURE__*/React.createElement(YAxis, {
    tick: {
      fill: INK_SOFT,
      fontSize: 11,
      fontFamily: "'Space Grotesk',sans-serif"
    },
    tickLine: false,
    axisLine: false,
    width: 44,
    allowDataOverflow: true,
    tickFormatter: v => v + "m",
    domain: [0, 24],
    ticks: [0, 6, 12, 18, 24]
  }), /*#__PURE__*/React.createElement(ReferenceLine, {
    y: avgDep,
    stroke: ACCENT2,
    strokeDasharray: "5 4",
    strokeOpacity: 0.55,
    label: {
      value: `55-yr avg ${avgDep.toFixed(0)} mths`,
      position: "insideBottomRight",
      fill: ACCENT2,
      fontSize: 10,
      fontFamily: "'Space Grotesk',sans-serif"
    }
  }), /*#__PURE__*/React.createElement(Area, {
    type: "monotone",
    dataKey: "depositMonths",
    stroke: "none",
    fill: "url(#fill2)"
  }), /*#__PURE__*/React.createElement(Line, {
    type: "monotone",
    dataKey: "depositMonths",
    stroke: ACCENT2,
    strokeWidth: 2.4,
    dot: false,
    activeDot: {
      r: 4.5,
      fill: ACCENT2,
      stroke: "#fff",
      strokeWidth: 2
    }
  }), /*#__PURE__*/React.createElement(Tooltip, {
    cursor: {
      stroke: ACCENT2,
      strokeOpacity: 0.35
    },
    content: /*#__PURE__*/React.createElement(DepositCard, {
      accent: ACCENT2
    })
  })))), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "12px 0 0",
      fontSize: 11.5,
      lineHeight: 1.55,
      color: INK
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      color: STRESS
    }
  }, "Read this as payment burden, not a valuation."), " ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT
    }
  }, "This is the monthly repayment as a share of pay, so it is driven heavily by the interest rate \u2014 the ~15% rates of 1989\u201390 make it peak higher than 2007 or 2022. It is ", /*#__PURE__*/React.createElement("i", null, "not"), " Nationwide's house price-to-earnings ratio, which excludes borrowing costs and instead peaks in the low-rate booms of 2007 and 2022.")), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "9px 0 0",
      fontSize: 11.5,
      lineHeight: 1.55,
      color: INK
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      color: ACCENT2
    }
  }, "The deposit hurdle is the mirror image."), " ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT
    }
  }, "Months of gross pay to save the 20% deposit = 20% of the house price \xF7 monthly pay. Because it strips out interest entirely, it tracks the price-to-earnings ratio \u2014 worst in the 2007 and 2022 booms (~20 months), not 1989 (~15). Read together, the two charts split the cost of buying into its borrowing half and its saving-up half, which peak in different eras.")), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "9px 0 0",
      fontSize: 11,
      lineHeight: 1.6,
      color: INK_SOFT
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "How it's built."), " For each year the monthly repayment on an 80% loan against the Nationwide average house price is computed at that year's mortgage rate over a ", term, "-year term, then divided by gross monthly pay \u2014 so wage inflation is captured directly in the denominator (no separate CPI adjustment). The denominator is mean weekly earnings across ", /*#__PURE__*/React.createElement("i", null, "all"), " employees (including part-time), so a single-earner share reads higher than a full-time-only measure would \u2014 one average wage cannot, and historically could not, carry the average house alone. The pay denominator is gross (pre-tax); take-home shares run higher. The ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "Gross / Net-of-MIRAS"), " toggle optionally nets off mortgage-interest relief (abolished April 2000): relief on the interest on the first \xA325k (1974\u201382) / \xA330k (1983\u201399) of the loan, at the basic income-tax rate pre-1991 then the declining statutory rate (25\u219220\u219215\u219210%). Assuming a single basic-rate taxpayer, it cuts the pre-2000 line most in the 1970s\u2013early-80s (up to ~15\u201319 pts, when the whole loan sat under the cap) and barely at all by the late 1990s; from 2000 the two series are identical."), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: "7px 0 0",
      fontSize: 11,
      lineHeight: 1.6,
      color: INK_SOFT
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      color: INK
    }
  }, "Sources & splices."), " House prices \u2014 Nationwide HPI \u201CUK house price since 1952\u201D (All Houses UK, annual mean of quarters). Mortgage rate \u2014 Bank of England ", /*#__PURE__*/React.createElement("i", null, "A Millennium of Macroeconomic Data"), " v3.1, spliced variable mortgage rate (1970\u201398), then BSA quoted 2-yr fixed 75%-LTV rate (1999\u20132026); the 1998\u219299 splice also marks a shift from a variable/SVR concept to a new-lending fixed rate (the overlap gap is ~0.3 pts). Earnings \u2014 BoE Millennium mean average weekly earnings (1970\u20132016) chained to ONS AWE total pay, series KAB9 (2017\u201326). 2026 is part-year. Mean-vs-median and all-employee-vs-full-time caveats as above."));
}
function Stat({
  label,
  value,
  big,
  accent
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "2px 0"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: "500 10px/1 'Space Grotesk',sans-serif",
      letterSpacing: ".06em",
      textTransform: "uppercase",
      color: INK_SOFT
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "tnum",
    style: {
      marginTop: 4,
      fontFamily: "'Space Grotesk',sans-serif",
      fontWeight: big ? 700 : 600,
      fontSize: big ? 21 : 15,
      color: big && accent ? accent : INK
    }
  }, value));
}
function Card({
  active,
  payload,
  accent,
  netMode
}) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const netted = netMode && d.relief > 0;
  const row = (k, v, color) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 22,
      fontSize: 12,
      margin: "3px 0"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT
    }
  }, k), /*#__PURE__*/React.createElement("span", {
    className: "tnum",
    style: {
      fontWeight: 600,
      fontFamily: "'Space Grotesk',sans-serif",
      color: color || INK
    }
  }, v));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#fff",
      border: `1px solid ${GRID}`,
      borderRadius: 10,
      padding: "11px 13px",
      boxShadow: "0 8px 24px rgba(22,35,58,.12)",
      minWidth: 190
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: "700 15px 'Space Grotesk',sans-serif",
      marginBottom: 7,
      color: accent
    }
  }, d.year), row("Avg house price", gbp0(d.price)), row("Mortgage rate", d.rate.toFixed(1) + "%"), row("Salary", gbp0(d.earn)), row(netted ? "Payment (gross)" : "Monthly payment", gbp(d.grossPay)), netted && row("MIRAS relief", "−" + gbp(d.relief), STRESS), netted && row("Payment (net)", gbp(d.netPay)), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 1,
      background: GRID,
      margin: "7px 0"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 22
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT,
      fontSize: 12
    }
  }, netMode ? "Share of pay (net of MIRAS)" : "Share of gross pay"), /*#__PURE__*/React.createElement("span", {
    className: "tnum",
    style: {
      fontWeight: 700,
      fontFamily: "'Space Grotesk',sans-serif",
      color: accent
    }
  }, d.share.toFixed(0), "%")));
}
function DepositCard({
  active,
  payload,
  accent
}) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const row = (k, v) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 22,
      fontSize: 12,
      margin: "3px 0"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT
    }
  }, k), /*#__PURE__*/React.createElement("span", {
    className: "tnum",
    style: {
      fontWeight: 600,
      fontFamily: "'Space Grotesk',sans-serif"
    }
  }, v));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#fff",
      border: `1px solid ${GRID}`,
      borderRadius: 10,
      padding: "11px 13px",
      boxShadow: "0 8px 24px rgba(22,35,58,.12)",
      minWidth: 190
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: "700 15px 'Space Grotesk',sans-serif",
      marginBottom: 7,
      color: accent
    }
  }, d.year), row("Avg house price", gbp0(d.price)), row("20% deposit", gbp0(d.deposit)), row("Salary", gbp0(d.earn)), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 1,
      background: GRID,
      margin: "7px 0"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 22
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: INK_SOFT,
      fontSize: 12
    }
  }, "Deposit in months' pay"), /*#__PURE__*/React.createElement("span", {
    className: "tnum",
    style: {
      fontWeight: 700,
      fontFamily: "'Space Grotesk',sans-serif",
      color: accent
    }
  }, d.depositMonths.toFixed(1))));
}
ReactDOM.createRoot(document.getElementById("root")).render( /*#__PURE__*/React.createElement(App, null));