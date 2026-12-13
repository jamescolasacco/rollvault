import archive from "./filmCameraArchive.json";

// A tuple lists the display model first, then regional names for the same body.
// Keep variants with different features separate (e.g. AE-1 vs AE-1 Program).
type Model = string | [string, ...string[]];

function models(brand: string, entries: Model[]) {
  return entries.map((entry) => {
    if (typeof entry === "string") return { name: `${brand} ${entry}` };
    const [model, ...aliases] = entry;
    return { name: `${brand} ${model}`, aliases: aliases.map((alias) => `${brand} ${alias}`) };
  });
}

export const filmCameras: { name: string; aliases?: string[] }[] = [
  // Common starting points before a photographer has any roll history.
  { name: "Canon AE-1" },
  { name: "Pentax K1000" },
  { name: "Nikon F3" },
  { name: "Olympus OM-1" },
  { name: "Minolta X-700" },
  { name: "Leica M6" },
  { name: "Canon AE-1 Program" },
  { name: "Nikon FM2" },
  { name: "Olympus Mju II", aliases: ["Olympus Mju 2", "Olympus Stylus Epic", "Olympus Infinity Stylus Epic"] },
  { name: "Contax T2" },
  { name: "Pentax 17" },
  { name: "Mamiya 7" },
  { name: "Hasselblad 500C/M" },

  // Canon Camera Museum lists US, European and Japanese names together.
  ...models("Canon", [
    "A-1", "AV-1", "AT-1", "AL-1", "F-1", "New F-1", "EF", "EX EE", "EX Auto",
    ["FTb", "FTb QL"], "FT QL", "TL QL", "TLb", "TX", "FX", "FP", "Pellix", "Pellix QL",
    "T50", "T60", "T70", "T80", "T90", "Canonflex", "Canonflex RM", "Canonflex R2000",
    "P", "7", "7s", "VI-L", "VI-T", "VT", "VL", "L1", "IId", "IIf", "III", "IV Sb",
    ["Canonet QL17 GIII", "Canonet GIII QL17", "Canonet QL17 G3"],
    "Canonet QL17", "Canonet QL19", "Canonet QL25", "Canonet 28", "Canonet", "Canonet S",
    "Demi", "Demi S", "Demi C", "Demi EE17", "Demi EE28", "Dial 35", "Dial 35-2",
    "EOS-1V", "EOS-1N", "EOS-1N RS", "EOS-1", "EOS-3", ["EOS 5", "EOS A2E"], "EOS A2",
    "EOS 650", "EOS 620", ["EOS 600", "EOS 630"], ["EOS 10S", "EOS 10", "EOS 10 QD"], "EOS RT",
    ["EOS Rebel 2000", "EOS 300", "EOS Kiss III"],
    ["EOS Rebel G", "EOS 500N", "New EOS Kiss"],
    ["EOS Rebel XS", "EOS 500", "EOS Kiss"],
    ["EOS Rebel Ti", "EOS 300V", "EOS Kiss 5"],
    ["EOS Rebel T2", "EOS 300X", "EOS Kiss 7"],
    ["EOS Rebel K2", "EOS 3000V", "EOS Kiss Lite"],
    ["EOS Rebel", "EOS 1000"], ["EOS Rebel S", "EOS 1000F"],
    ["EOS Rebel II", "EOS 1000N"], ["EOS Rebel S II", "EOS 1000FN"],
    "EOS Rebel X", "EOS Rebel GII", ["EOS 3000", "EOS 88"], ["EOS 3000N", "EOS Rebel XS N", "EOS 66"],
    ["EOS Elan", "EOS 100"], ["EOS Elan II", "EOS 50"], ["EOS Elan IIE", "EOS 50E"],
    ["EOS Elan 7", "EOS 33"], ["EOS Elan 7E", "EOS 30", "EOS 7"],
    ["EOS Elan 7N", "EOS 33V"], ["EOS Elan 7NE", "EOS 30V"],
    ["AF35M", "Sure Shot", "Autoboy"], ["AF35M II", "Autoboy 2"],
    ["AF35ML", "Super Sure Shot", "Autoboy Super"], ["Sure Shot Supreme", "Autoboy 3", "Top Shot"],
    ["Sure Shot Max", "Autoboy Mini", "Prima 5"], ["Sure Shot Owl", "Prima AF-7"],
    ["Sure Shot A-1", "Autoboy D5", "Prima AS-1"], "Sure Shot WP-1",
    ["Sure Shot Tele Max", "Prima Twin S", "Autoboy Mini T"],
    ["Sure Shot Sleek", "Prima Mini II", "Autoboy F XL"],
    ["Sure Shot 115u", "Prima Super 115u", "Autoboy N115"],
    ["Sure Shot 130u", "Prima Super 130", "Autoboy N130"],
    ["Sure Shot 105 Zoom", "Prima Super 105", "Autoboy Luna 105"],
    ["Sure Shot 76 Zoom", "Prima Zoom 76", "Autoboy Juno 76"],
    ["Sure Shot Z115", "Autoboy S", "Prima Super 115"],
    ["Sure Shot Z135", "Autoboy S II", "Prima Super 135"], ["Autoboy Luna", "Prima Super 28V"],
  ]),

  ...models("Nikon", [
    "F", "F2", "F4", "F5", "F6", "F100", "FM", "FM2n", "FM3A", "FE", "FE2", "FA",
    "FG", "FG-20", "EM", "FM10", "FE10", "F Photomic", "F Photomic FTn",
    "F2 Photomic", "F2S", "F2SB", "F2A", "F2AS", "F3HP", "F3/T", "F3AF", "F3P",
    "F4S", "F4E", "FM2/T", "EL2", "Nikkorex F", "Nikkorex 35",
    ["F-301", "N2000"], ["F-501", "N2020"], ["F-401", "N4004"], ["F-401S", "N4004S"],
    ["F-401X", "N5005"], ["F-601", "N6006"], ["F-601M", "N6000"],
    ["F-801", "N8008"], ["F-801S", "N8008S"], ["F90", "N90"], ["F90X", "N90S"],
    ["F80", "N80"], ["F75", "N75"], ["F70", "N70"], ["F65", "N65"],
    ["F60", "N60"], ["F55", "N55"], ["F50", "N50"],
    "S", "S2", "S3", "S4", "SP", "M", "I",
    ["L35AF", "Pikaichi"], ["L35AF2", "One Touch"], "L35AF3", "One Touch 100",
    "L35AW AF", "L35TW AF", "35Ti", "28Ti", ["Lite Touch AF", "AF600"], "Lite Touch Zoom 70W",
    "Lite Touch Zoom 120 ED", "Zoom Touch 500", "Fun Touch",
    "Nikonos II", "Nikonos III", "Nikonos IV-A", "Nikonos V", "Nikonos RS",
  ]),
  ...models("Nikkormat", ["FT", "FTn", "FT2", "FT3", "FS", "EL", "ELW"]),

  ...models("Pentax", [
    "ME Super", "ME", "MX", "LX", "KX", "KM", "K2", "K2 DMD", "MG", "MV", "MV1",
    ["Super A", "Super Program"], ["Program A", "Program Plus"], ["A3", "A3000"],
    ["P30", "P3"], ["P30n", "P3n"], "P30t", "P50", ["PZ-1", "Z-1"], ["PZ-1p", "Z-1p"],
    ["Spotmatic", "Spotmatic SP"], ["Spotmatic II", "Spotmatic SP II"], "Spotmatic F",
    "SP500", "SP1000", "Electro Spotmatic",
    "ES", "ES II", "SV", "S1a", "S2", "S3", "Auto 110", "Auto 110 Super",
    "SFX", "SFXn", "SF7", "Z-5p", "Z-20", "Z-50p", "*ist", "MZ-S", "MZ-3",
    ["MZ-5", "ZX-5"], ["MZ-5n", "ZX-5n"], ["MZ-7", "ZX-7"], ["MZ-10", "ZX-10"],
    ["MZ-30", "ZX-30"], ["MZ-50", "ZX-50"], ["MZ-M", "ZX-M"],
    "PC35AF", "PC35AF-M", ["Espio Mini", "UC-1"], "Espio 738S", "Espio 738G", "Espio 80",
    "Espio 90MC", "Espio 105Mi", "Espio 115G", "Espio 120Mi", "Espio 140", "Espio 160",
    "Espio 170SL", "Espio 200", "Espio 24EW", "IQZoom 110", "Zoom 70X",
    "67", "67II", "6x7", "6x7 MLU", "645", "645N", "645NII",
  ]),

  ...models("Olympus", [
    "Trip 35", "XA", "XA2", "XA1", "XA3", "XA4 Macro", ["Mju", "Mju I", "Infinity Stylus", "Stylus"],
    "OM-1n", "OM-2", "OM-2n", "OM-3", "OM-3Ti", "OM-4", ["OM-4Ti", "OM-4T"],
    "OM-10", ["OM-20", "OM-G"], ["OM-30", "OM-F"], ["OM-40", "OM-PC"],
    ["OM-2 Spot/Program", "OM-2S Program"], "OM-2000", "OM-707", "OM-101", "FTL",
    "Pen F", "Pen FT", "Pen FV", "Pen", "Pen S", "Pen D", "Pen D2", "Pen D3",
    "Pen EE", "Pen EE-2", "Pen EE-3", "Pen EES", "Pen EES-2", "Pen EF", "Pen W",
    "35 RC", "35 SP", "35 SPn", "35 RD", "35 DC", "35 EC", "35 EC2", "35 ECR",
    "35 ED", "35 LC", "35 UC", "35-S", "35-S II", "35 LE",
    ["Mju II Zoom 80", "Stylus Epic Zoom 80"], ["Mju II Zoom 115", "Stylus Epic Zoom 115"],
    ["Mju II Zoom 170", "Stylus Epic Zoom 170"], ["Mju Zoom 70", "Infinity Stylus Zoom"],
    ["Mju Zoom 105", "Infinity Stylus Zoom 105"], ["Mju Zoom 140", "Infinity Stylus Zoom 140"],
    ["Mju Zoom Wide 80", "Infinity Stylus Zoom Wide 80"], ["Mju III 150", "Stylus Epic 150"],
    ["AF-1", "Infinity"], "AF-10", "AF-10 Mini", "Trip AF", "Trip AF-20", "Trip MD",
    "Trip MD2", "Supertrip", "Superzoom 70", "Superzoom 120", "Superzoom 80 Wide",
    "IS-1000", "IS-2000", "IS-3000",
  ]),

  ...models("Minolta", [
    "SRT 101", ["SRT 102", "SRT 303", "SRT Super"], "SRT 100", "SRT 200",
    ["SRT 201", "SRT 101b"], ["SRT 202", "SRT 303b", "SRT 505"],
    "SR-1", "SR-2", "SR-3", "SR-7", "SR-M", ["XK", "XM", "X-1"],
    ["X-570", "X-500"], ["X-370", "X-300"], ["X-370n", "X-300s"], "X-9", "X-7A",
    ["XD-11", "XD-7", "XD"], "XD-5", "XD-s", ["XE-7", "XE-1", "XE"], "XE-5",
    "XG-1", "XG-7", "XG-9", "XG-M", "XG-A",
    "Hi-Matic", "Hi-Matic 7", "Hi-Matic 7S", "Hi-Matic 7SII", "Hi-Matic 9", "Hi-Matic 11",
    "Hi-Matic E", "Hi-Matic F", "Hi-Matic G", "Hi-Matic AF", "Hi-Matic AF2", "Hi-Matic S",
    "TC-1", "AF-C", "AF-S", "Freedom Zoom 90", "Riva Mini", "CLE", "Autocord",
    "Maxxum 7000", "Maxxum 5000", "Maxxum 9000",
    ["Maxxum 7000i", "Dynax 7000i", "Alpha 7700i"], ["Maxxum 700si", "Dynax 700si", "Alpha 707si"],
    ["Maxxum 800si", "Dynax 800si"], ["Maxxum 600si Classic", "Dynax 600si Classic"],
    ["Maxxum 9", "Dynax 9", "Alpha 9"], ["Maxxum 7", "Dynax 7", "Alpha 7"],
    ["Maxxum 5", "Dynax 5"], ["Maxxum 9xi", "Dynax 9xi"], ["Maxxum 7xi", "Dynax 7xi"],
  ]),

  ...models("Konica", [
    "C35", ["C35 E&L", "C35 V"], ["C35 Flashmatic", "C35 Automatic"], ["C35 FD", "Auto S3"],
    "C35 EF", "C35 EF3", "C35 EF3D", "C35 EFP", "C35 EFD", "C35 EFJ", "C35 AF", "C35 AF2",
    "C35 MF", "Auto S", "Auto S2", "Hexar AF", "Hexar RF", "Big Mini BM-201", "Big Mini BM-301",
    "Big Mini F", "Recorder", "Autoreflex T", "Autoreflex T2", "Autoreflex T3", "Autoreflex T4",
    "Autoreflex TC", "FS-1", "FC-1", "FT-1 Motor", "TC-X",
  ]),
  ...models("Leica", [
    "M3", "M2", "M4", "M4-2", "M4-P", "M5", "M6 TTL", "M7", "MP", "M-A", "CL",
    "I", "II", "III", "IIIa", "IIIb", "IIIc", "IIIf", "IIIg", "IIc", "IIf", "If",
    "Leicaflex", "Leicaflex SL", "Leicaflex SL2", "R3", "R4", "R4s", "R5", "R6", "R6.2",
    "R7", "R8", "R9", "Minilux", "Minilux Zoom", "CM", "CM Zoom", "C1", "C2", "C3",
    "Z2X", "AF-C1", "Mini", "Mini II", "Mini III", "Mini Zoom",
  ]),
  ...models("Contax", [
    "T3", "G1", "G2", "T", "T-VS", "T-VS II", "T-VS III", "Tix", "Aria", "S2", "S2b",
    "RTS", "RTS II", "RTS III", "139 Quartz", "137 MA", "137 MD", "159 MM", "167 MT",
    "ST", "RX", "RX II", "AX", "N1", "NX", "645", "I", "II", "IIa", "III", "IIIa",
  ]),
  ...models("Yashica", [
    "T4", ["T4 Super", "T5"], "T AF", "T2", "T3", "T Zoom", "Electro 35", "Electro 35 G",
    "Electro 35 GS", "Electro 35 GT", "Electro 35 GSN", "Electro 35 GTN", "Electro 35 CC",
    "Electro 35 CCN", "Electro 35 GX", "Electro 35 GL", "35 MF", "Lynx 14", "Lynx 5000",
    "Minister D", "Samurai X3.0", "FX-3", "FX-3 Super", "FX-3 Super 2000", "FX-D Quartz",
    "FX-7", "FR", "FR I", "FR II", "TL Electro X", "Mat-124G", "Mat-124", "Mat", "A", "D",
    "635", "44", "44 LM",
  ]),
  ...models("Voigtländer", [
    "Bessa R", "Bessa R2", "Bessa R2A", "Bessa R2M", "Bessa R3A", "Bessa R3M",
    "Bessa R4A", "Bessa R4M", "Bessa L", "Bessa T", "Bessa II", "Vito B", "Vito CLR",
    "Vitessa", "Vitomatic IIa", "Perkeo I", "Perkeo II",
  ]),
  ...models("Rollei", ["35", "35 S", "35 T", "35 SE", "35 TE", ["B35", "35 B"], "35 LED", "35AF"]),
  ...models("Rolleiflex", [
    "2.8A", "2.8B", "2.8C", "2.8D", "2.8E", "2.8F", "2.8GX", "2.8FX",
    "3.5E", "3.5F", "Automat", "T", "SL35", "SL35 E", "SL66", "SL66 E", "6006", "6008 Integral",
  ]),
  ...models("Rolleicord", ["II", "III", "IV", "V", "Va", "Vb"]),

  ...models("Mamiya", [
    "7II", "6", "6 MF", "RB67 Professional", "RB67 Pro S", "RB67 Pro SD",
    "RZ67 Professional", "RZ67 Pro II", "RZ67 Pro IID", "M645", "M645 1000S", "M645J",
    "645 Super", "645 Pro", "645 Pro TL", "645E", "645 AF", "645 AFD", "645 AFD II",
    "C2", "C3", "C33", "C220", "C220f", "C330", "C330f", "C330S", "Universal Press",
    "Super 23", "Sekor 1000 DTL", "Sekor 500 DTL", "ZE", "ZE-2", "ZE-X",
  ]),
  ...models("Hasselblad", [
    "500C", "501C", "501CM", "503CX", "503CXi", "503CW", "500EL", "500EL/M", "500ELX",
    "553ELX", "555ELD", "1600F", "1000F", "2000FC", "2000FC/M", "2003FCW", "201F", "202FA",
    "203FE", "205TCC", "205FCC", "SWC", "SWC/M", "903SWC", "905SWC", "XPan", "XPan II", "H1", "H2",
  ]),
  ...models("Bronica", [
    "ETR", "ETRS", "ETRSi", "SQ", "SQ-A", "SQ-Ai", "SQ-Am", "SQ-B", "GS-1", "RF645",
    "S", "C", "C2", "S2", "S2A", "EC", "EC-TL", "EC-TL II",
  ]),
  ...models("Fujifilm", [
    "GA645", "GA645i", "GA645W", "GA645Wi", "GA645Zi", "GS645", "GS645S", "GS645W",
    "GW690", "GW690II", "GW690III", "GSW690", "GSW690II", "GSW690III",
    "GW670II", "GW670III", "GW680III", "G690", "GL690", "GM670", "GF670", "GF670W",
    "GX680", "GX680II", "GX680III", "G617", "GX617", "TX-1", "TX-2",
    "Klasse", "Klasse S", "Klasse W", "Natura Black", "Natura Classica", "Tiara", "Tiara II",
    "Cardia Mini Tiara Zoom", "QuickSnap Flash 400", "QuickSnap Waterproof",
  ]).map(({ name }) => ({ name, aliases: [name.replace("Fujifilm", "Fuji")] })),
  ...models("Fujica", ["ST605", "ST705", "ST801", "ST901", "AX-1", "AX-3", "AX-5", "Half"]),
  ...models("Zeiss Ikon", ["ZM", "Contessa 35", "Contina II", "Contaflex Super", "Ikonta", "Super Ikonta"]),
  ...models("Agfa", ["Optima 535", "Optima 1035", "Optima 1535", "Silette", "Isolette II", "Isolette III"]),
  ...models("Minox", ["35 EL", "35 GL", "35 GT", "35 GT-E", "35 MB", "35 ML", "B", "C", "LX"]),
  ...models("Cosina", ["CT-1", "CT-1A", "CT-1 Super", "CX-2"]),
  ...models("Chinon", ["CM-4", "CM-5", "CE-4", "CE-5", "CP-7m"]),
  ...models("Praktica", ["MTL 3", "MTL 5", "MTL 5B", "LTL", "Super TL", "B200", "BX20"]),
  ...models("Zenit", ["E", "EM", "ET", "B", "TTL", "11", "12XP", "122"]),
  ...models("Zorki", ["1", "3", "4", "4K", "6"]),
  ...models("FED", ["2", "3", "4", "5", "5B"]),
  ...models("Kiev", ["4", "4A", "4M", "60", "88", "88 CM"]),
  ...models("Pentacon", ["Six", "Six TL"]),
  ...models("Graflex", ["Speed Graphic", "Crown Graphic", "Century Graphic"]),
  ...models("Plaubel Makina", ["67", "670", "W67"]),

  ...models("Kodak", [
    "Ektar H35", "Ektar H35N", "M35", "M38", "Ultra F9", "i60", "FunSaver", "Sport",
    "Retina IIa", "Retina IIc", "Retina IIIc", "Retina Reflex", "Retinette 1A",
    "Brownie Hawkeye", "Brownie No. 2", "Brownie Six-20", "Instamatic 100", "Instamatic 104",
  ]),
  { name: "Ilford Sprite 35-II" },
  { name: "Harman Reusable Camera" },
  ...models("Lomo", ["LC-A", "LC-A+", "LC-Wide", "LC-A 120", "Smena 8M", "Lubitel 166B", "Lubitel 166 Universal"]),
  ...models("Lomography", [
    "Diana F+", "Diana Mini", "La Sardina", "Fisheye No. 2", "Simple Use", "Sprocket Rocket",
    "ActionSampler", "SuperSampler", "LomoApparat", "LomoKino", "Konstruktor", "Spinner 360°",
  ]),
  ...models("Holga", ["120N", "120S", "120GN", "120CFN", "120GCFN", "120 WPC", "135", "135BC"]),

  ...models("Polaroid", [
    "SX-70", "SX-70 Model 2", "SX-70 Alpha 1", "SX-70 Sonar OneStep", "SLR 680", "SLR 690",
    "OneStep", "OneStep 2", "OneStep+", "Spirit 600", "Sun 660 AF", "Supercolor 635", "636 Closeup",
    "Impulse AF", "Spectra System", "Land Camera 100", "Land Camera 250", "Land Camera 350",
    "Now", "Now+", "Go", "I-2",
  ]),
  ...models("Fujifilm Instax", [
    "Mini 7S", "Mini 8", "Mini 9", "Mini 11", "Mini 12", "Mini 25", "Mini 40",
    "Mini 50S", "Mini 70", "Mini 90 Neo Classic", "Mini 99", "Square SQ1", "Square SQ6",
    "Square SQ40", "Wide 100", "Wide 200", "Wide 210", "Wide 300", "Wide 400",
  ]),
  // Preserve the common starting points above, then add the sourced model list.
  ...(archive.cameras as [string, number, ...string[]][]).map(([name, , ...aliases]) =>
    aliases.length ? { name, aliases } : { name }),
];
