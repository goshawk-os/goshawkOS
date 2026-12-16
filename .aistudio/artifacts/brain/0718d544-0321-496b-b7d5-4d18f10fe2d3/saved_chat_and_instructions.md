# mydesktop.club — v3.0.4 Live Launch Notes (Dual AI & Classic Edition)

**Version**: `v3.0.4`  
**Live Site**: `https://mydesktop.club`  

---

## 1. Amend / Modify Existing AI Creations (`v3.0.4`)
- **Select & Amend from Your AI Creations Gallery**:
  - Hover over any thumbnail in **Your AI Creations** and click **`Amend Image`**, or click the **`Amend`** button directly on any creation card's action strip.
  - Automatically loads that creation onto the **4K Preview Stage**, opens the **Amend Selected Wallpaper** prompt box, and focuses the input.
- **Direct Amendment Prompt Drawer on 4K Preview Stage**:
  - Enter natural instructions describing what to change (e.g., *"Change the background to a warm sunset beach"*, *"Change outfit to a black leather jacket"*, *"Make it nighttime with neon rain"*, or *"Add @Sam standing beside her"*).
  - Includes 1-click amendment starters (`Golden Hour Sunset`, `Night Neon Rain`, `Pure OLED Black`, `Change Outfit`, `Cinematic Depth`, `Boost Vibrancy`) and full **`@character` autocomplete** (`@Valen`, `@Aria`, `@Sam`).
  - Preserves your original wallpaper untouched in **Your AI Creations** and saves the amended image as a brand-new 4K creation right at the top of your gallery so you can keep making iterative changes step by step.

## 2. Test-Site Custom Characters Synced to Live Site (`v3.0.4`)
- Synced all three test-site custom characters along with their full-resolution portrait files and portrait variation histories to `https://mydesktop.club`:
  1. **Valen Rex (`@Valen`)**
  2. **Aria Vance (`@Aria`)**
  3. **Samantha Knight (`@Sam`)** (including all saved portrait variations)
- Added shared club character library syncing (`user_id = 'shared'`) across SQLite and Firestore so custom characters remain visible and editable across sessions and accounts.

## 3. Dual Side-by-Side Modes (AI Only & Classic)
- **Header & Lite Mode Switcher**: Clean `AI Only | Classic` toggle in the main navigation bar and Lite Gallery.
- **AI-Only Mode**:
  - Displays exclusively AI-created wallpapers and published AI Wallpaper Studio creations.
  - Uses the streamlined AI categories (`People`, `Vehicles and Transport`, `Animals and Creatures`, `Landscapes`, `Space`, `Sci-Fi`).
  - Full access to **AI Wallpaper Studio** (requires choosing an AI category before publishing to the gallery); no access to WallScan.
- **Classic Mode**:
  - Displays exclusively non-AI Classic photography, digital art, and 3D wallpapers (all AI creations excluded).
  - Uses the multi-tier Classic category hierarchy (with `A.I. Creations` removed).
  - Full access to **WallScan**; no access to AI Wallpaper Studio.
  - **Classic Upload AI Filter**: Automatically detects AI-generated uploads in Classic mode and provides a 1-click button to switch to the AI-Only upload section with a suggested AI category.

## 4. Custom AI Characters, Iterative Workshop & `@name` Reuse (`v3.0.3`+)
- **Persistent Saved Character Gallery**:
  - Custom characters are saved across SQLite, Firestore (`site_config`), and merge-safe browser storage so they are never overwritten or forgotten across sessions or logins.
  - Visual **Saved Character Gallery** inside AI Wallpaper Studio displays each character's `1:1` portrait, Name, `@Handle`, quick **`@Use`**, **Edit/Tweak**, and **Delete** controls.
- **Iterative Character Studio Workshop**:
  - **Generate New Look**, **Tweak Current Portrait**, **Upload** reference photo, and switch between **Generated Variations** before saving.
- **`@name` Autocomplete & Multimodal Likeness Lock**:
  - Typing `@` in either the main Wallpaper Prompt or the Amend Wallpaper Prompt opens a live autocomplete picker of your saved characters and locks their facial likeness via multimodal reference portraits.
