# 美术资源

九张图均使用内置图像生成工具（ImageGen）从文字生成，未使用外部人物或现成游戏美术。实际入库的是为网页压缩的 WebP。下方保留原始英文提示词，提示词中的目标尺寸和最终交付尺寸可能不同。

| 成品 | 实际像素 | 用途 |
|---|---:|---|
| [officers.webp](officers.webp) | 916 × 1717 | 指挥官档案、任命卡、剧情、编队、飞行技能 |
| [nebula.webp](nebula.webp) | 1774 × 887 | 主菜单和母星远景背景 |
| [planet.webp](planet.webp) | 1774 × 887 | 远景星球与航线预览 |
| [rock.webp](rock.webp) | 512 × 512 | 小行星和岩面质感 |
| [meadow.webp](meadow.webp) | 640 × 640 | 母星近地草甸和地面细节 |
| [veil.webp](veil.webp) | 1774 × 887 | 碎星带与霜环的冷色星云 |
| [cinder.webp](cinder.webp) | 1774 × 887 | 熔火星云与暗域的尘埃结构 |
| [alloy.webp](alloy.webp) | 1254 × 1254 | 船体装甲、面板缝与金属粗糙度 |
| [scutes.webp](scutes.webp) | 640 × 640 | 外星生物的鳞片、虹膜与熔岩裂纹 |

## 使用方式

- `officers.webp` 为三行三列共九位角色的图集。按从左至右、从上至下依次是岚、老周、伊洛、罗岩、祁衡、塞拉、星枢、妮娜和卡里姆。换图时与 [人员定义](../game/officers.js) 保持同一顺序。姓名、稀有度、星级和技能都由游戏绘制，可以独立调整。
- [资源打包](../entry/assets.mjs) 在构建时内嵌贴图。直接打开主游戏 HTML 即可运行，无需另行复制此目录。WebGL 贴图通过 [纹理缓存](../game/textures.js) 共享。
- 舰体、尾焰、轨道环、地形起伏、门环、城市建筑、敌人和战斗特效仍由实时渲染产生。

## 生成提示词

### officers.webp

```text
Use case: stylized-concept. Asset type: one single PRODUCTION TEXTURE ATLAS for an original Chinese mobile space strategy RPG. Portrait-oriented 1536x1920 sheet. Exactly nine separate full-bleed rectangular portrait paintings tiled seamlessly edge-to-edge in a strict perfectly even THREE columns by THREE rows grid. All cells same size at precise thirds of the image. Absolutely no frames, gaps, margins, text, letters, logos, stars for rarity, numbers, badges with text or watermarks. Each cell has its OWN background and one distinct centered head and shoulders portrait of an adult officer. No body or hair crosses any cell boundary. Frame each as a close-up from just above the head to upper chest, eyes at 42% down its cell, with a small breathing space above hair, no hands. Expressions and facing directions vary, all engaging, faces large and legible as thumbnails.
Art direction: sophisticated premium semi-realistic hand-painted character key art with crisp focus, rich dimensional faces, expressive human eyes, fine hair, beautiful painterly brushwork, mature heroic science fiction. Cohesive high-end art direction, strong silhouette, dark navy and ivory futuristic uniforms with metallic accents, striking filmic amber key and cool neon rim light, atmospheric starship interior bokeh and cosmic light in background. Different signature colors and facial structure. No helmets over faces, no nudity, no chibi, no photorealism. Characters are original.
ROW ONE left to right: 1. Lan, confident young adult Chinese female helm officer with short midnight-blue asymmetrical bob tucked behind one ear, bright eyes, white flight collar, small cyan headset, turquoise lights. 2. Zhou, broad older Chinese male chief engineer with messy salt-and-pepper hair, grey stubble, metal goggles pushed high on forehead, weathered orange technical suit, warm easy grin and golden industrial light. 3. Ilo, adult female astrobiologist, warm brown skin, luminous silver-white long curly hair swept to one side, beautiful thoughtful eyes and white high neck lab uniform with violet iridescent trim, lavender background.
ROW TWO left to right: 4. Luo, fierce athletic young adult Chinese male ace with swept spiky dark hair with copper streak, scar cutting eyebrow, dark armored flight suit red raised collar, red-orange light. 5. Qi, commanding stern older East Asian male admiral with swept-back white hair, short angular white beard and a dark navy formal military coat with gold epaulettes, dramatic gold eclipse glow behind. 6. Sera, elegant adult Black woman with dark skin and braided updo, golden ear cuff, teal silk and graphite quartermaster uniform, serene direct gaze, green light.
ROW THREE left to right: 7. Aster, enigmatic porcelain and black titanium humanoid android with expressive symmetrical human-like artificial faceplate, glowing turquoise eyes, no hair, geometric segmented crown, deep azure light. 8. Nina, bold adult woman pilot with auburn high ponytail, messy bangs and freckles, navy and yellow racing pressure suit with thick silver collar, golden sunset light. 9. Kareem, serious middle aged West Asian man with black wavy hair tied back, neatly trimmed black beard and moustache, luminous blue monocular cyberoptic on one eye and dark blue armored coat, indigo background.
Strict 3x3 aligned atlas, horizontal and vertical boundaries exactly at 33.33 and 66.67 percent, with no divider lines, no typography.
```

### nebula.webp

```text
Use case: stylized-concept. Production environment texture for original 3D spaceflight game, 3072 x 1536, extremely wide exact 2:1 full spherical equirectangular panorama. A magnificent deep space skybox with fine photographic nebula detail, cinematic, rich blacks and natural color, calm stretches of exceptionally dark navy ink-black velvety vacuum, scattered pinprick stars in varying sizes and subtle blue and warm white temperatures, faint luminous silvery-cyan and petrol-blue nebula filaments with deep layered dust lanes curling diagonally behind them, a very subtle trace of warm copper backlit dust. Sense of lightyears of scale and immense loneliness. Subtle, refined, majestic, almost tangible vast depth in a telescope exposure. Art direction for AAA science fiction, luminous crisp edges of the dust clouds, shadowy foreground dark dust, airy pale light shining from behind. Strongest cloud structure and light in the upper right of center, diagonal line of interest across the middle third. Large areas of open black negative space to show movement and see foreground gameplay. Seamless dark matching edges left and right. Top and bottom very dark and subtle. A single seamless panoramic image. No large stars, no solar disk, no planets, no asteroids, no large objects, no spacecraft, no figures, no city, no horizon, no ground, no rings, no beams, no lens flare, no typography, no UI, no frame.
```

### planet.webp

```text
Production PBR albedo texture map for a real-time 3D science fiction game. A single flat seamless equirectangular 2:1 full-surface map of a fictional life-bearing Earthlike exoplanet, total texture covering the entire rectangular image edge to edge, exactly like an unlabelled high resolution photographic satellite mosaic viewed directly from overhead for UV mapping on a sphere. 3072x1536. Exquisite natural photorealistic geological texture: vast rich deep navy ocean contrasts with turquoise shoals and shallow coastal shelves, groups of irregular archipelagos, fragmented continents with rugged mountain ranges, ochre dry canyons, deep green forests and river deltas. Authentic swirling thin white atmospheric cloud bands and cyclones speckled over deep blue seas and some continents. White ice caps stretching at top and bottom poles. Seamless wrap at left and right edges. Even full daylight albedo across all longitudes. This should be the flat texture skin for wrapping a 3D planet. Only terrain and weather, no visible horizon or globe, no curvature, no space, no stars, no black margins, no night, no shading from day to night, no specular highlight, no shadows except delicate cloud shadows. NO grid, NO lines, NO labels, NO writing or metadata of any kind.
```

### rock.webp

```text
Use case: production material texture for a near-field 3D deep-space asteroid in an original science fiction game. A flat, fully seamless tileable, perfectly square 1024x1024 rock surface texture. Dense extremely detailed weathered meteoric stone with interesting sharp chiseled fractures, soft granular grey regolith, a few eroded shallow impact pits, craggy porous igneous rock, fissures, tiny facets that hint at metal ore. Monochromatic greyscale heightmap-like albedo with medium grey average luminance and local ambient occlusion. Make the large features around 1/5th of the texture width and intricate fractal detail smaller. Beautiful naturalistic relief, crisp. Even diffuse illumination, no major shadows or directional sunlight, strictly orthographic straight down. Perfect top-bottom and left-right repeat. Fill the whole image with the contiguous rock surface. No sky, stars, horizon, individual separate stones or objects, no graphic elements, typography, logos or frame.
```

### meadow.webp

```text
Use case: production game material. Create a perfectly square, seamless, repeating aerial albedo texture of beautiful rolling meadow terrain as seen perfectly orthographically straight down from a high-flying aircraft, covering a patch of approximately 100 meters by 100 meters of flat ground. Designed as the lush temperate valley terrain under the city in a high-end sci-fi settlement game. The image is entirely a continuous carpet of grasses, small clumps of bushes and tiny low wild plants arranged in winding organic patches, fading into natural areas of exposed ochre earth and fine pale sandy gravel. A hint of tiny wildflowers. Variegated soft jade and fresh olive green grasses, fresh mint highlights and deep cool teal moss, luminous moss golden-green highlights like a lush temperate summer field. Beautiful naturalistic, realistic fine detail, clean and pleasing, with exceptional small-scale texture across the surface. No obvious centre or vignette. Terrain detail from fine grass to broad patches approx. 10%-20% width. Even diffuse illumination across the entire frame, sunless, no directional shadows. Seamless tileability essential with NO visible borders. NO trees, no large objects, no cliffs, no paths or roads, no man-made objects, no structures, no people, no vehicles, no clouds or fog or skies, no water, no symbols, letters, text, grid or UI. Render as the finished usable ground texture itself, filling the entire artboard edge to edge.
```

### veil.webp

```text
Use case: photorealistic-natural. Create a single premium 2:1 WIDE equirectangular deep interstellar sky environment panorama texture for an original realistic science fiction spacecraft simulator. Seen in space, all-sky astrophotography, pitch black midnight blue empty space punctuated by lots of EXTREMELY FINE pinprick stars. A gorgeous narrow oblique Milky Way arc, intricate photoreal East Veil Nebula wispy folding clouds across the middle. Sculptural filaments of soft silver and muted champagne dust on left, changing to a rich cyan teal emission nebula on the right. Tangled billowing ebony extinction lanes with very fine luminous edges, tiny sparkling embedded star nurseries. One concentration of incredibly detailed iridescent ivory tendrils near 55% from left, just above horizontal center. No dominant star or center focal point. Extraordinary microcontrast and depth, restrained luminance, breathtaking but physically believable. Big sinuous S bend of nebula surrounded by dark negative space, 70% black. No planets, no horizon or ground, no rocks, no foreground, no space ships or figures, no sun, no giant spiral galaxy, no lens flares, no typography or graphic elements, no watermarks, no borders. Left and right edges both deep nearly black navy fade with only pinpricks. Top and bottom dark. Pure panoramic game texture.
```

### cinder.webp

```text
Use case: photorealistic-natural. One wide seamless panoramic equirectangular 2:1 distant nebula SKY TEXTURE. Ultra-detailed astrophotography inspired by supernova remnants photographed by advanced space telescopes. Asymmetrical, vast cosmic distance. Dense pitch black star fields of incredibly tiny uneven pinpricks. From lower left to upper right, dramatic diagonal billowing cliffs of dark red, rust and carmine hydrogen dust with sculptural narrow golden and pale peach luminous filamentary edges framing the birthing stars. A haunting salmon-red occulting wave at x=39% y=47%, pockets of blue-violet star clusters, unearthly indigo dark dust across right. Many layers of subtle velvet shadow, dramatic, luxurious, physically plausible fine detail, 65 percent dark near-black negative space. No large suns. No black hole or spiral, no planets, no foreground, no ground, no horizon, no asteroids, no ships or human figures, no lens flares, no text, no border. No central object. The leftmost and rightmost 8 percent of the frame have to be almost black with some scattered stars, as for a seamlessly wrapping skybox, same for top and bottom.
```

### alloy.webp

```text
Generate a seamless square PBR basecolor TEXTURE TILE, orthographic flat top-down, high-end realistic far future exploration spacecraft skin. Full frame flush level alloy surface subdivided into asymmetric LARGE ceramic white hull panels and a few small repeating inspection hatch covers with tiny detailed hex bolts, charcoal hairline seams, few dark recessed vents and microscopic traces of grime, slight scuffs, edge wear and hairline scratches. Ceramic armor panels with clipped corners and mostly straight long borders arranged mainly along horizontal axis. Touches of engineering details like very small notches and inset latches in the metal. Subtle and restrained. 85% smooth unbroken porcelain pale grey areas. Soft perfectly diffuse ambient light, no directional cast shadow and no gradients. Neutral monochrome pale silver-white with subtle different value panels. Simple and believable industrial design. Approximately 5-8 horizontal rows of panels span entire tile, with an occasional small line of slits, not a busy pattern. Texture runs to all edges, repeatable tile. NO text, letters, numbers or stencils, no center symbol, no decals or logo, no light source, no perspective, no surrounding space, NO borders, no symmetry. Pure orthographic photographic material map.
```

### scutes.webp

```text
A pure seamless tileable material TEXTURE, square, extreme close-up of realistic pearlescent aquatic creature skin filling frame edge to edge, a monochromatic silvery gray PBR skin albedo. Broad organically varying pattern of tightly fitted small irregular rounded hexagonal scales arranged in slightly curved horizontal rows like a magnificent ocean reptile's skin. Rich wrinkles, natural subdivisions, fine network of crevices, scattered freckles, color variations, some groups of smaller and some larger smoother scales. Many scales, about 36 across. Matte even lighting, minimal shadows, subtle gloss. Medium-dark grey to pale grey tonal range. Professional video game texture atlas, flat orthographic surface. No prominent raised sharp edges. NO limbs, no face, no eye, no readable creature silhouette, no background, no type, no border or graphic elements or other objects.
```
