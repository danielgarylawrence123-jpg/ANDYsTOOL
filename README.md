# Provo Body Shop Estimator

Minimal phone-friendly estimator and invoice web app for `Provo Body Shop` and `Andy the fixer`.

## Live Link

- Live site: https://danielgarylawrence123-jpg.github.io/ANDYsTOOL/
- GitHub repo: https://github.com/danielgarylawrence123-jpg/ANDYsTOOL

## Features

- English and Haitian Creole language toggle
- Light and dark mode toggle
- Customer, vehicle, estimate, and preview tabs
- Local browser storage for saved estimates
- Search saved customers by name, invoice number, or vehicle
- Itemized parts and labor sections with totals
- Printable preview for PDF export
- JPG download summary
- Share links for email, text, and WhatsApp
- Searchable vehicle make and model inputs with custom typing allowed

## Files

- `index.html` - app structure
- `styles.css` - theme, layout, and print styling
- `app.js` - app behavior, local storage, preview, and share actions
- `data/translations.js` - English and Haitian Creole copy
- `data/cars.js` - editable make and model list

## Run

Open `index.html` in a browser.

For the best phone experience, use the live GitHub Pages link above or host it with any static server.

## Notes

- PDF export uses the browser print dialog with the built-in preview tab.
- JPG export creates a branded summary image from the estimate data.
- Email, text, and WhatsApp buttons open the chosen app with a prefilled message.
