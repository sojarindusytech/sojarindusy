-- Product descriptions for all 58 products, from Sojar Indusy Catalog v8.1
-- (catalog page = products.series_no). Run once in the Supabase SQL editor; safe to re-run.
--
-- products.description        -> "Overview" tab (intro + specifications list)
-- products.short_description  -> JSON map read by ProductDetailsClient / ProductCard:
--   {"all": ..., "global": ..., "<attribute id>": ..., "<attribute name>": ...}
--   "all" = All tab + catalog cards. Each linked HRC series (HRC 45 / 55 / 65) gets the
--   catalog grade text, keyed by attribute id and name. Other attributes fall back to "all".

BEGIN;

WITH d(id, overview, short_all) AS (VALUES
('0d3a2730-785c-4d8c-b957-8a0204b9de8e'::uuid,
 'Solid carbide 2-flute flat end mill for slotting, plunging, side milling and pocketing. The large flute space clears chips quickly in full-width slots, and the square corner leaves a flat floor and true 90° walls.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute flat end mill, 35° helix, Ø1–25 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('c58ab282-b51f-4e25-bb6b-b8fcecd98bdc'::uuid,
 'Solid carbide 4-flute flat end mill for side milling, shouldering, profiling and finishing. Four flutes allow higher feed rates and a finer wall finish, and the square corner leaves a flat floor and true 90° walls.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute flat end mill, 35° helix, Ø1–25 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('daf9f5ae-1475-4289-94f3-5827f512d5cf'::uuid,
 'Solid carbide 2-flute long shank flat end mill for slotting and pocketing in deep or hard-to-reach areas. The long shank gives extra reach into deep pockets and clears fixtures and clamps.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long shank flat end mill, 35° helix, Ø2.5–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('9c53b319-9918-4781-857b-b75a7f95daeb'::uuid,
 'Solid carbide 4-flute long shank flat end mill for side milling and finishing in deep or hard-to-reach areas. The long shank gives extra reach into deep pockets and clears fixtures and clamps.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long shank flat end mill, 35° helix, Ø2.5–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('affd8981-ed58-4d1d-982b-42b848e54e4b'::uuid,
 'Solid carbide 2-flute long flute flat end mill for deep slotting and deep side milling. The long flute machines deep walls and thick material in a single pass.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling; tall walls and thick material in one pass
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long flute flat end mill, 35° helix, Ø2.5–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('75cf4170-5176-4c22-981e-96e0952a6fd0'::uuid,
 'Solid carbide 4-flute long flute flat end mill for deep side milling and profiling of tall walls. The long flute machines deep walls and thick material in a single pass.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling; tall walls and thick material in one pass
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long flute flat end mill, 35° helix, Ø2.5–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('fdbf2fc1-6513-427d-ae19-aa24d558395d'::uuid,
 'Solid carbide 6-flute flat end mill for high-feed side milling and finishing. Six cutting edges and a 45° helix give high feed rates and a superior wall finish with light radial engagement.

Specifications:
• Flutes: 6
• Helix angle: 45°
• Diameter (D): 6–20 mm
• Flute length (H): 16–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 6–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: High-feed side milling, finishing and light radial cuts
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 6-flute flat end mill, 45° helix, Ø6–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('2d8250d1-61ee-4c65-bd33-05e13134d8ae'::uuid,
 'Solid carbide 2-flute ball nose end mill for 3D profiling, contouring and copy milling of die and mould surfaces. The open flutes clear chips well in roughing and semi-finishing.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute ball nose end mill, 30° helix, Ø1–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('3117f0d2-1e98-4073-b5d9-a0dc81c935c2'::uuid,
 'Solid carbide 4-flute ball nose end mill for high-feed 3D finishing and semi-finishing. Four flutes give higher feed rates and a finer finish on contoured die and mould surfaces.

Specifications:
• Flutes: 4
• Helix angle: 30°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute ball nose end mill, 30° helix, Ø1–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('90bc3a0f-c446-4044-ba19-2f682c1c5655'::uuid,
 'Solid carbide 2-flute long shank ball nose end mill for 3D profiling in deep cavities. The long shank gives extra reach into deep pockets and clears fixtures and clamps.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long shank ball nose end mill, 30° helix, Ø1–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('9c09914d-693b-414e-b035-701dbda09244'::uuid,
 'Solid carbide 4-flute long shank ball nose end mill for 3D finishing in deep cavities. The long shank gives extra reach into deep pockets and clears fixtures and clamps.

Specifications:
• Flutes: 4
• Helix angle: 30°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long shank ball nose end mill, 30° helix, Ø1–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('bdee06a8-23fd-4ec9-be7b-1d81372df9d4'::uuid,
 'Solid carbide 2-flute corner radius end mill for slotting, pocketing and 3D roughing. The corner radius strengthens the cutting edge against chipping and leaves a radiused fillet at the wall-floor junction.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 1–12 mm
• Corner radius (R): 0.2–3 mm
• Flute length (H): 2–24 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Shoulder milling, pocketing, 3D roughing and fillet machining
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute corner radius end mill, 35° helix, Ø1–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('fa0a2628-a253-48dc-aad5-6e8c2bcb5b1e'::uuid,
 'Solid carbide 4-flute corner radius end mill for shoulder milling, pocketing and high-feed roughing. The corner radius strengthens the cutting edge, extends tool life and leaves a radiused fillet at the wall-floor junction.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 1–12 mm
• Corner radius (R): 0.2–3 mm
• Flute length (H): 2–24 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Shoulder milling, pocketing, 3D roughing and fillet machining
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute corner radius end mill, 35° helix, Ø1–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('b55b2616-d39f-4a94-9ee4-c447be89cd9b'::uuid,
 'Solid carbide 2-flute long shank corner radius end mill for deep pockets and cavities. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The corner radius protects the cutting edge and leaves a radiused fillet.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 3–12 mm
• Corner radius (R): 0.2–3 mm
• Flute length (H): 6–24 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 4–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Shoulder milling, pocketing, 3D roughing and fillet machining; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long shank corner radius end mill, 35° helix, Ø3–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('902e638b-85ca-4b74-983c-c7296d9a5559'::uuid,
 'Solid carbide 4-flute long shank corner radius end mill for deep pockets and cavities. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The corner radius protects the cutting edge and leaves a radiused fillet.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 3–12 mm
• Corner radius (R): 0.2–3 mm
• Flute length (H): 6–24 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 4–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Shoulder milling, pocketing, 3D roughing and fillet machining; deep or hard-to-reach areas
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long shank corner radius end mill, 35° helix, Ø3–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('38ff348d-f435-4b40-ae6f-b27a4a3fa0c8'::uuid,
 'Solid carbide 2-flute long neck flat end mill for deep pockets, ribs and narrow slots. The relieved neck avoids wall contact at depth, while the short cutting edge stays rigid for accurate size and finish.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 1–4 mm
• Flute length (H): 1–4 mm
• Effective length (H1): 4–35 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–6 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Deep pockets, ribs, narrow slots and deep-wall finishing
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long neck flat end mill, 35° helix, Ø1–4 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('9723124a-5c1b-4fe2-acb4-2c5b0e21ea5d'::uuid,
 'Solid carbide 4-flute long neck flat end mill for deep-reach finishing of pockets, ribs and cavity walls. The relieved neck avoids wall contact at depth, while the short cutting edge stays rigid for a straight wall and fine finish.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 1–4 mm
• Flute length (H): 1–4 mm
• Effective length (H1): 4–35 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–6 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Deep pockets, ribs, narrow slots and deep-wall finishing
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long neck flat end mill, 35° helix, Ø1–4 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('83bd6210-e176-4990-839c-ed26de36cabc'::uuid,
 'Solid carbide 2-flute long neck ball nose end mill for deep 3D profiling of ribs and cavities. The relieved neck avoids contact with steep walls at depth, while the short ball tip stays rigid for an accurate profile.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 1–4 mm
• Flute length (H): 1–4 mm
• Effective length (H1): 4–35 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–6 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Deep 3D profiling and finishing of ribs, cavities and steep walls
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 2-flute long neck ball nose end mill, 30° helix, Ø1–4 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('c5cb5129-f908-4e16-841d-f6fbc535dc0e'::uuid,
 'Solid carbide 4-flute long neck ball nose end mill for deep 3D finishing of steep mould surfaces. The relieved neck avoids wall contact at depth, and four flutes give higher feeds with a fine finish.

Specifications:
• Flutes: 4
• Helix angle: 30°
• Diameter (D): 1–4 mm
• Flute length (H): 1–4 mm
• Effective length (H1): 4–35 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–6 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Deep 3D profiling and finishing of ribs, cavities and steep walls
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute long neck ball nose end mill, 30° helix, Ø1–4 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('29f9fefd-64ab-48bb-b60a-1084fd5ed206'::uuid,
 'Solid carbide 2-flute micro diameter flat end mill for fine slots, small pockets and precision detail work in moulds, electronics and medical components.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 0.1–0.9 mm
• Flute length (H): 0.2–1.8 mm
• Overall length (L): 50 mm
• Shank diameter (D2): 4 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Micro slotting, small pockets, fine grooves and precision detail machining
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Medical devices, die & mould, electronics and precision engineering',
 'Solid carbide 2-flute micro diameter flat end mill, 35° helix, Ø0.1–0.9 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('7280d7e0-58aa-46da-8379-2f4e881dc54f'::uuid,
 'Solid carbide 2-flute micro diameter ball nose end mill for fine 3D detail and small radius finishing in micro moulds, electrodes and precision parts.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 0.2–0.9 mm
• Flute length (H): 0.4–1.8 mm
• Overall length (L): 50 mm
• Shank diameter (D2): 4 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Micro 3D profiling, fine radius finishing, engraving and electrode machining
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Medical devices, die & mould, electronics and precision engineering',
 'Solid carbide 2-flute micro diameter ball nose end mill, 30° helix, Ø0.2–0.9 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('c2aaca87-ac36-472a-b484-61a35ac3cc40'::uuid,
 'Solid carbide 4-flute heavy cutting end mill for deep slotting and high metal removal. Built to take high radial and axial loads for stable machining at aggressive depths of cut.

Specifications:
• Flutes: 4
• Helix angle: 45°
• Diameter (D): 3–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 5–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Heavy slotting, deep shoulder milling and high metal removal
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute heavy cutting end mill, 45° helix, Ø3–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('a62fd942-54b7-4bb7-8bde-9cd306ec1900'::uuid,
 'Solid carbide 4-flute flat end mill for stainless steel and other tough, work-hardening alloys. The unequal 43° / 45° helix breaks up harmonics and suppresses chatter for a stable cut and longer tool life.

Specifications:
• Flutes: 4
• Helix angle: 43° / 45° unequal
• Diameter (D): 6–20 mm
• Flute length (H): 16–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 6–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Slotting, side milling, shouldering, pocketing and profiling
• Materials: Austenitic and martensitic stainless steels and other work-hardening alloys
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute flat end mill for stainless steel, 43° / 45° unequal helix, Ø6–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('29f72782-ca40-42bd-83e4-9c4deaf0ba51'::uuid,
 'Solid carbide 3-flute roughing end mill for high metal removal. The roughing profile breaks chips into small segments, lowering cutting force, heat and vibration, and three flutes give ample chip space for deep cuts.

Specifications:
• Flutes: 3
• Helix angle: 35°
• Diameter (D): 6–20 mm
• Flute length (H): 16–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 6–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: High-volume roughing, deep slotting and bulk material removal
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 3-flute roughing end mill, 35° helix, Ø6–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('95dfa86e-6bfd-4ed5-bb7d-2641f02a4b46'::uuid,
 'Solid carbide 4-flute roughing end mill for stable, high-feed roughing. The roughing profile breaks chips into small segments, lowering cutting force, heat and vibration before finishing.

Specifications:
• Flutes: 4
• Helix angle: 35°
• Diameter (D): 6–20 mm
• Flute length (H): 16–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 6–20 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: High-volume roughing, deep slotting and bulk material removal
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute roughing end mill, 35° helix, Ø6–20 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('33ee4486-2de4-4a24-b1bd-9b50feb4d864'::uuid,
 'Solid carbide 2-flute drill for accurate, high-productivity holes up to 3 × diameter deep. Superior wear resistance and long tool life for precise high-speed drilling.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 3–16 mm
• Flute length (H): 20–65 mm
• Overall length (L): 62–115 mm
• Shank diameter (D2): 6–16 mm
• Grade: SIH55 carbide (HRC 45–55)

Applications:
• Operations: Drilling holes up to 3 × diameter deep
• Materials: Carbon steels, alloy steels and cast iron up to HRC 55
• Industries: Automotive, oil & gas, power generation and general engineering',
 'Solid carbide solid carbide drill, 3xD, 30° helix, Ø3–16 mm. SIH55 series for HRC 45–55.'),
('4ba7fb23-3d36-4051-a670-bd328f8397a9'::uuid,
 'Solid carbide 2-flute drill for accurate holes up to 5 × diameter deep. Superior wear resistance and long tool life for precise high-speed drilling.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 3–16 mm
• Flute length (H): 26–83 mm
• Overall length (L): 66–133 mm
• Shank diameter (D2): 6–16 mm
• Grade: SIH55 carbide (HRC 45–55)

Applications:
• Operations: Drilling holes up to 5 × diameter deep
• Materials: Carbon steels, alloy steels and cast iron up to HRC 55
• Industries: Automotive, oil & gas, power generation and general engineering',
 'Solid carbide solid carbide drill, 5xD, 30° helix, Ø3–16 mm. SIH55 series for HRC 45–55.'),
('bcfdbc37-e6af-411d-bf69-f3f8d7401770'::uuid,
 'Solid carbide 2-flute through-coolant drill for holes up to 3 × diameter deep. Coolant delivered through the drill to the cutting point flushes chips out and controls heat for higher speeds and longer tool life.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 3–16 mm
• Flute length (H): 20–65 mm
• Overall length (L): 62–115 mm
• Shank diameter (D2): 6–16 mm
• Grade: SIH55 carbide (HRC 45–55)

Applications:
• Operations: Drilling holes up to 3 × diameter deep, high-speed drilling with internal coolant
• Materials: Carbon steels, alloy steels and cast iron up to HRC 55
• Industries: Automotive, oil & gas, power generation and general engineering',
 'Solid carbide through-coolant carbide drill, 3xD, 30° helix, Ø3–16 mm. SIH55 series for HRC 45–55.'),
('847c0866-1736-4f21-a4f3-37733ef1d1fc'::uuid,
 'Solid carbide 2-flute through-coolant drill for holes up to 5 × diameter deep. Coolant delivered through the drill to the cutting point flushes chips out of deeper holes and controls heat.

Specifications:
• Flutes: 2
• Helix angle: 30°
• Diameter (D): 3–16 mm
• Flute length (H): 26–83 mm
• Overall length (L): 66–133 mm
• Shank diameter (D2): 6–16 mm
• Grade: SIH55 carbide (HRC 45–55)

Applications:
• Operations: Drilling holes up to 5 × diameter deep, high-speed drilling with internal coolant
• Materials: Carbon steels, alloy steels and cast iron up to HRC 55
• Industries: Automotive, oil & gas, power generation and general engineering',
 'Solid carbide through-coolant carbide drill, 5xD, 30° helix, Ø3–16 mm. SIH55 series for HRC 45–55.'),
('61081623-9377-49cb-bbc9-c904d4fdd89b'::uuid,
 'Solid carbide 4-flute dovetail end mill for dovetail slots, undercuts and angled edges on fixtures, slides, machine parts and tool and die work.

Specifications:
• Flutes: 4
• Helix angle: 45°
• Diameter (D): 3–12 mm
• Cutting height (H): 0.8–2.9 mm
• Effective length (H1): 3–7 mm
• Overall length (L): 50–75 mm
• Shank diameter (D2): 4–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Dovetail slots, undercuts, angled edges and slide ways
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 4-flute dovetail end mill, 45° helix, Ø3–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('2565f0f9-2b95-4b43-a09b-1340a7348a0e'::uuid,
 'Solid carbide 6-flute dovetail end mill for dovetail slots and undercuts. Six cutting edges give higher feeds and a finer finish on the dovetail flanks.

Specifications:
• Flutes: 6
• Helix angle: 45°
• Diameter (D): 8–12 mm
• Cutting height (H): 1.9–2.9 mm
• Effective length (H1): 5–7 mm
• Overall length (L): 60–75 mm
• Shank diameter (D2): 8–12 mm
• Grade: SIH55 Ultra-Fine carbide (HRC 45–55) and SIH65 Nano-Grain carbide (HRC 55–65)

Applications:
• Operations: Dovetail slots, undercuts, angled edges and slide ways
• Materials: Carbon, alloy and tool steels and cast iron up to HRC 55 (SIH55); hardened steels from HRC 55 to 65 (SIH65)
• Industries: Die & mould, automotive, aerospace, medical devices and general engineering',
 'Solid carbide 6-flute dovetail end mill, 45° helix, Ø8–12 mm. SIH55 (HRC 45–55) and SIH65 (HRC 55–65) series.'),
('b5ac9f4e-a76d-4dc3-9027-025e940511b9'::uuid,
 'Solid carbide 1-flute upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The single flute gives maximum chip space at high spindle speeds. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute upcut end mill for soft metal, 35° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('c3feec8b-524f-4b5c-bf38-d90b2d178d5c'::uuid,
 'Solid carbide 1-flute downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The single flute gives maximum chip space at high spindle speeds. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute downcut end mill for soft metal, 35° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('14cb18ef-a0f7-4f04-a485-8623b64449f3'::uuid,
 'Solid carbide 1-flute long shank upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute long shank upcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('fb21c45f-572b-4bb9-960e-b31fed5bc1a7'::uuid,
 'Solid carbide 1-flute long shank downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute long shank downcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('a47330ff-197f-4fdb-948d-f69ea43a4e38'::uuid,
 'Solid carbide 1-flute long flute upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long flute machines deep walls and thick material in a single pass. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute long flute upcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('c7ed26c1-d12e-4b8d-8ac2-bf88d1a97e24'::uuid,
 'Solid carbide 1-flute long flute downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long flute machines deep walls and thick material in a single pass. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 1
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 1-flute long flute downcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('c9eb9107-7084-47f8-80e2-22331cadbefa'::uuid,
 'Solid carbide 2-flute upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The 45° helix gives a smooth shearing cut. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 2
• Helix angle: 45°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute upcut end mill for soft metal, 45° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('dd125d39-ea6b-4086-bb03-d0dfd170c890'::uuid,
 'Solid carbide 2-flute downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The 45° helix gives a smooth shearing cut. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 2
• Helix angle: 45°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute downcut end mill for soft metal, 45° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('9b89c4de-43e8-4bfb-9e7c-805524d45f82'::uuid,
 'Solid carbide 2-flute long shank downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute long shank downcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('61e81744-f5cf-434f-93c2-1aa5c845385c'::uuid,
 'Solid carbide 2-flute long shank upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute long shank upcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('4de83e25-9a91-4161-9cf5-4a942d43c9af'::uuid,
 'Solid carbide 2-flute long flute downcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long flute machines deep walls and thick material in a single pass. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute long flute downcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('cabe2d8b-53d2-4168-9a3d-25db6331b23c'::uuid,
 'Solid carbide 2-flute long flute upcut end mill. Designed for aluminium, copper and other soft non-ferrous metals. The long flute machines deep walls and thick material in a single pass. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 2
• Helix angle: 35°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute long flute upcut end mill for soft metal, 35° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('696f3e87-ce74-40bb-ae69-df7dd1cd404b'::uuid,
 'Solid carbide 3-flute upcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute upcut end mill for soft metal, 45° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('27d5f71f-a216-4b72-9cfa-e3ad364c7c7a'::uuid,
 'Solid carbide 3-flute upcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute upcut end mill for soft metal, 55° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('74bfdf8f-a605-4ede-a07d-93ffd70d2ba2'::uuid,
 'Solid carbide 3-flute downcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute downcut end mill for soft metal, 45° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('33550bf5-2ae6-465e-a4c6-2cd864fc41d9'::uuid,
 'Solid carbide 3-flute downcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 1–25 mm
• Flute length (H): 3–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–25 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute downcut end mill for soft metal, 55° helix, Ø1–25 mm. For aluminium, copper and soft metals.'),
('2683db44-6a46-43a6-b4d2-ab5d629760f0'::uuid,
 'Solid carbide 3-flute long shank upcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long shank upcut end mill for soft metal, 45° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('d2d630a3-8191-49e7-bbc3-c62ecd19cb75'::uuid,
 'Solid carbide 3-flute long shank upcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long shank upcut end mill for soft metal, 55° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('bcd06ec4-a82c-4256-ae6e-ed76f014cca9'::uuid,
 'Solid carbide 3-flute long shank downcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long shank downcut end mill for soft metal, 45° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('59bb743c-4036-4dbf-8c9a-5e92c7786adf'::uuid,
 'Solid carbide 3-flute long shank downcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The long shank gives extra reach into deep pockets and clears fixtures and clamps. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 2.5–20 mm
• Flute length (H): 9–45 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; deep or hard-to-reach areas
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long shank downcut end mill for soft metal, 55° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('890e1aa7-2cc3-41bc-9ea8-84ae3f8fb27e'::uuid,
 'Solid carbide 3-flute long flute upcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The long flute machines deep walls and thick material in a single pass. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long flute upcut end mill for soft metal, 45° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('e094c111-a724-49f3-9940-a7ce8c8afbc6'::uuid,
 'Solid carbide 3-flute long flute upcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The long flute machines deep walls and thick material in a single pass. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Slotting, pocketing and profiling where fast chip evacuation is needed; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long flute upcut end mill for soft metal, 55° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('3153fcca-bbeb-4007-be3e-73af7a5ecbfd'::uuid,
 'Solid carbide 3-flute long flute downcut end mill with a 45° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The 45° helix gives a smooth shearing cut and fast chip evacuation. The long flute machines deep walls and thick material in a single pass. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long flute downcut end mill for soft metal, 45° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('9af75aeb-f9ab-408b-ab5c-3eb2ec4d68a1'::uuid,
 'Solid carbide 3-flute long flute downcut end mill with a 55° helix. Designed for aluminium, copper and other soft non-ferrous metals. Three flutes allow higher feed rates than 1- and 2-flute tools. The high 55° helix gives a light, free cut and a bright side-wall finish. The long flute machines deep walls and thick material in a single pass. The downcut helix pushes chips down, leaving a clean, burr-free top edge and holding thin material flat.

Specifications:
• Flutes: 3
• Helix angle: 55°
• Diameter (D): 2.5–20 mm
• Flute length (H): 12–80 mm
• Overall length (L): 75–150 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: Profiling and cutting of sheet and thin parts with a clean top edge; tall walls and thick material in one pass
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute long flute downcut end mill for soft metal, 55° helix, Ø2.5–20 mm. For aluminium, copper and soft metals.'),
('369f5d5f-fdf9-4507-bd2b-1526301000e7'::uuid,
 'Solid carbide 2-flute ball nose upcut end mill for 3D profiling of aluminium, copper and other soft metals. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 2
• Helix angle: 45°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 2-flute ball nose upcut end mill for soft metal, 45° helix, Ø1–20 mm. For aluminium, copper and soft metals.'),
('d220693c-dfd6-45cf-b360-b184f6d78880'::uuid,
 'Solid carbide 4-flute ball nose upcut end mill for high-feed 3D finishing of aluminium, copper and other soft metals. The upcut helix lifts chips up and out of the cut, preventing re-cutting and heat build-up.

Specifications:
• Flutes: 4
• Helix angle: 45°
• Diameter (D): 1–20 mm
• Flute length (H): 2–40 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 3–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: 3D profiling, contouring, copy milling and surface finishing
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 4-flute ball nose upcut end mill for soft metal, 45° helix, Ø1–20 mm. For aluminium, copper and soft metals.'),
('a30c2633-6b50-48c6-be7e-607290a932e4'::uuid,
 'Solid carbide 3-flute roughing end mill for high metal removal in aluminium, copper and other soft metals. The roughing profile breaks long chips into small segments, lowering cutting force and vibration.

Specifications:
• Flutes: 3
• Helix angle: 45°
• Diameter (D): 6–20 mm
• Flute length (H): 16–45 mm
• Overall length (L): 50–100 mm
• Shank diameter (D2): 6–20 mm
• Grade: SIH45 Micro-Grain carbide for soft metals (aluminium, copper)

Applications:
• Operations: High-volume roughing, deep slotting and bulk material removal
• Materials: Aluminium and aluminium alloys, copper and other soft non-ferrous metals
• Industries: Automotive, aerospace, electrical and general engineering',
 'Solid carbide 3-flute roughing end mill for soft metal, 45° helix, Ø6–20 mm. For aluminium, copper and soft metals.')
),
-- Grade text per series (catalog page 3), matched on the HRC number in the attribute name.
series(num, txt) AS (VALUES
 ('45', 'SIH45 series: Micro-Grain carbide (ISO K20–K40, 0.6 µm grain, 8–10% Co, HV10 1680 / HRA 92.3), designed for machining soft metals such as aluminium and copper.'),
 ('55', 'SIH55 series: Ultra-Fine carbide (ISO K20–K30, 0.4 µm grain, 10–12% Co, HV10 1760 / HRA 92.7) for materials in the HRC 45–55 range, with reliable performance in high-speed cutting.'),
 ('65', 'SIH65 series: Nano-Grain carbide (0.2 µm grain, 10–12% Co, HV10 1970 / HRA 93.7) with special high-quality coatings, for accurate high-speed cutting of hardened materials in the HRC 55–65 range.')
)
UPDATE products p
SET description = d.overview,
    short_description = (
      jsonb_build_object('all', d.short_all, 'global', d.short_all)
      || coalesce((
        SELECT jsonb_object_agg(kv.k, s.txt)
        FROM product_attributes pa
        JOIN attributes a ON a.id = pa.attribute_id
        JOIN series s ON a.name ILIKE '%HRC%' AND a.name ~ s.num
        CROSS JOIN LATERAL (VALUES (a.id::text), (a.name)) kv(k)
        WHERE pa.product_id = p.id
      ), '{}'::jsonb)
    )::text,
    updated_at = now()
FROM d
WHERE p.id = d.id;

-- Check: every product with its new text.
SELECT title, series_no, left(description, 70) AS overview, short_description
FROM products ORDER BY title;

COMMIT;  -- replace with ROLLBACK; to undo if the result looks wrong
