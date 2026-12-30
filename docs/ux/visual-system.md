# Visual system

Read this before building any screen. Viktor chose the style and palette on 2026-12-30.
Screens: https://claude.ai/artifact/C9uMUCZGk7zjNQQ1e4iLCu

**Style:** Minimalism. White space, type does the work, thin or no borders, no decoration, subtle hover.
**Genre:** Quiet for working screens, Data for results: one main number per screen, explained in plain words.
**Signature moment:** the number trail. Pick any number and see where it came from: raw file, filter, formula, check.

## Colours

| Token | Hex | Use |
|---|---|---|
| background | `#FEF2ED` | Page |
| surface | `#FFFFFF` | The one panel that matters on a screen |
| text | `#311B11` | Text, benchmark dot in charts |
| primary | `#A47864` | Main button, chart bars, active step line |
| on-primary | `#111111` | Text on primary |
| accent | `#5C3D2E` | "Needs a fix" label, checkbox. Use rarely |
| on-accent | `#FFFFFF` | Text on accent |

Tints made from the palette:

| Token | Hex | Use | Contrast on background |
|---|---|---|---|
| link | `#8D6553` | Links and text buttons | 4.65 |
| muted | `#6F5648` | Secondary text | 6.17 |
| line | `#E8D5CB` | Row lines, disabled button | Decorative |

`primary` as text on the background is only 3.51, below the 4.5 minimum. Always use `link` for text.
Never show status by colour alone; write the word.

## Type and spacing

- One family: Be Vietnam Pro, weights 400, 500, 600. It covers Vietnamese and English. The app ships the font files,
  because it must work offline.
- Page title 40 to 56, section title 20 to 24, body 16 to 18, small 14. Nothing below 14.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 72. Radius 6 for buttons and panels.
- Tables: one dark line under the header, light lines between rows. Numbers align right with tabular figures.

## Behaviour

- One main button per screen. Touch targets are at least 44 px.
- Hover changes a row or link lightly. No motion is needed to understand anything.
- Works at 390 px and at desktop width. Wide tables scroll inside their own box.

## Words

- Say what happened, then what to do: "36,1% số dòng không có tỷ lệ tái nhập viện".
- Buttons name the action: "Tạo dự án", "Dùng dữ liệu này", "Đăng dự án".
- Vietnamese writes 67,1% and 18.330. English writes 67.1% and 18,330.
- Portfolio pages describe only what Viktor did himself, in his words.

## Empty, error and success states

- No project yet: one sentence and "Tạo dự án".
- A number does not match: the title names it, both values are shown, and publishing stays locked.
- Published: "Dự án đã sẵn sàng để gửi đi", with the link and a way to take it down.
