# UI kit

The code-built UI (Vide panels: hub, settings, keybinds, crosshair editor, loadout, results, scoreboard, match HUD) shares one look and a few building blocks, so a new window is mostly data. Studio-authored UI (the HUD frames under `Root`, Touch, TouchGun...) keeps its own look.

## Pieces (`src/core/ui`)

| Piece | What it is |
|---|---|
| `Theme` (`theme.luau`) | `Colors`, `Fonts`, `Sizes`, `PanelTransparency` and `hover(color)`. No window defines its own palette: change a value here and every panel follows. |
| `Components.Panel` | The card: themed rounded frame, padding, optional title, a vertical list for children, anchored on screen, sized to its content, with the `UIScale` the fit hook drives. |
| `Components.Button` | The button: themed, hover tint on desktop (not on touch), press feedback (`Animations.pressable`), `enabled` and `selected` states, finger-sized height on touch. |
| `Hooks.useFitScale(root, frame)` | Keeps the frame's `UIScale` so the panel fits the screen (`LayoutMath.fitScale`): 1 when it fits, smaller on a phone, never below 0.4. |
| `LayoutMath` (pure, tested) | `fitScale`, `touchHeight` (min 44 px on touch), `unscaled`. |

## Building a window

1. A pure module for any decision (when to show, what a value means) with a spec in `tests/` (`write-tests` skill).
2. A component in `core/ui/components/` that only draws: `Panel({ name, title, width }, { rows..., Button({...}) })`, no state, props are values and callbacks.
3. A window in `features/ui/apps/windows/` with the contract (`new`, `open`, `close`, own `Trove`), `Hooks.useRoot(self.trove, build)`, then `panel.Parent = controller.root` and `Hooks.useFitScale(controller.root, panel)`. Register it in `windows/init.luau`.
4. Use `Theme` for every color, font and radius; use `Button` for controls. Settings rows are different: they are clones of Studio templates bound by `Core/UI/Rows/ProgressRow`, `ToggleRow` and `KeybindRow`.

## Mobile rules

- Every control is at least 44 px tall on touch (`Button` does it for you; for a custom control use `LayoutMath.touchHeight`).
- A panel never overflows: it goes through `useFitScale` (the vote cards, results, loadout and scoreboard do; the Studio-authored settings window scales with its own `UIAspectRatioConstraint`).
- No hover-only behaviour: hover is only a tint, and `Button` skips it on touch.
- Keep primary actions in the lower half of the screen where thumbs are; the hub's PLAY is the first button of the menu column on the left.

## Studio-authored HUDs (button states, icons, readable values)

**Button states** (`Core/UI/ButtonEffects`, started by the `ButtonEffects` HUD app; every state is visual only, the owning app decides when a button is enabled):

| Tag (set in Studio, or by the HUD app) | Rest | Hover | Pressed | Disabled (`Interactable = false`) |
|---|---|---|---|---|
| `UIButton` (Studio parts `UIScale`, `SelectionStroke`, `Shine`) | 1 | scale 1.1 + stroke + shine sweep | 0.9 | dimmed |
| `UITab` (the lobby menu tabs) | 1 | scale 1.1, icon lifts and tilts | (the window owns the selected look) | dimmed |
| `UIPress` (touch controls, the currency "+"; tagged by the HUD app, a `UIScale` is created) | 1 | none (a finger has no hover) | 0.9 | dimmed |

Disabled dims the button's own image or background and its direct text and image children by half (`DISABLED_DIM`) and restores the authored look when it is enabled again. Every kind also plays the hover and click sound (`AudioManager:playUI`, nothing until the assets exist). Not covered on purpose: the settings sliders (`Progress`, their own drag logic), the toggle switch and the keybind buttons (their rows animate them).

**Icons** (audit 2026-12-04, 21 icons): all are white (`ImageColor3` 1, 1, 1) with `ScaleType.Fit`; touch button icons are 48-53% of their button (Fire 60/125, Scope 60/120, Jump 80/150, Slide 50/100, Melee/Reload/Switch 40/80); the arsenal icons share one frame size. Findings to fix in Studio (art, not code): the Store tab icon draws smaller than the other three tabs (74 px against 83 px); the vote map pictures use `Crop` and the settings reset icon `Stretch` (both intended: a picture and a square). Every icon has its own image id, so a shared icon pack (one style, one stroke weight) is a content task.

**Readable values** (`Core/Utils/Math/HudMath`, pure and tested): the health **bar** (never the number, which keeps its own colour) is white when full, a soft light green down to 140 of 200, shifts to yellow (yellow at 100) and is red from 75 down; the number pulses under 30% and every hit flashes the bar red; the ammo counter is amber when a quarter or less of the magazine is left, red and blinking when empty, and the line under it reads `RELOAD` (empty) or `RELOADING` (reloading) instead of the weapon name.

**Touch layout** (static review of the Studio objects plus a capture in the device emulator, 2026-12-04): control sizes are fixed pixels inside the `Touch` window (Fire 125, Scope 120, Jump 150, Slide 100, Melee/Reload/Switch 80), all above the 44 px minimum. Fixed: on a small phone the Roblox topbar icons (Settings, Scoreboard) sat over the top-centre status bar and hid its clock; the `Status` bars now stay below `GuiService.TopbarInset` on touch. Not testable from here: the emulator cannot be switched on through the Studio MCP, so the thumb zones and text sizes were judged from that one capture and the authored sizes; re-check on the Device Emulator (a small phone and a tablet) before the phase is closed.

## Not in the kit yet

`PathDebug` and `RoundDebug` still use their own colors; there is no shared icon pack (see the icon audit above) and no keyboard/gamepad navigation of the menus. Objective prompts of the match HUD wait for a mode with an objective (Phase 2: CTF or Domination).
