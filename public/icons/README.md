# Extension Icons

This directory contains the extension icons for Polyglot Web Translator.

## Logo Files

The extension uses theme-aware logo files:

- `polyglot_web_translator_logo_dark_theme.png` - Logo for dark theme/backgrounds
- `polyglot_web_translator_logo_white_theme.png` - Logo for light theme/backgrounds

## Usage

- **Manifest/Toolbar**: Uses dark theme logo (looks good on most browser toolbars)
- **Popup/Options/SidePanel**: Uses CSS `<picture>` element with `prefers-color-scheme` media query for automatic theme switching

## Design Guidelines

- Use a simple, recognizable design
- Works well at small sizes
- Both dark and light theme variants available
- Follow [Chrome Web Store icon guidelines](https://developer.chrome.com/docs/webstore/images/)
