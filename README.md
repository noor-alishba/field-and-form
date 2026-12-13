# FIELD & FORM — men's canvas workwear store (preview)

A static, multi-page ecommerce site built with plain HTML, CSS and JavaScript. No build step and no framework, so it can go straight to Vercel as a static site.

There are no external JavaScript libraries. Scroll animations (split headlines, image masks, drawn lines, parallax) use IntersectionObserver and CSS transitions, and nothing takes over the page scroll: vertical wheel and trackpad scrolling always move the page. The lookbook is browsed by clicking, dragging, swiping sideways or Shift + wheel.

## Run it locally

Any static file server works. From this folder, use one of these:

```bash
# Python 3 (Windows: use "py" instead of "python" if needed)
python -m http.server 8000
# then open http://localhost:8000
```

```bash
# Node.js
npx serve .
# then open the address it prints (usually http://localhost:3000)
```

You can also double-click `index.html`. Everything works from the file system too, but a local server is closer to how Vercel serves the site.

## Deploy to Vercel

Import the folder as a project with the framework preset **Other**. Leave the build command empty and set the output directory to the project root. `vercel.json` turns on clean URLs, so `/shop` serves `shop.html`, and `404.html` is used for unknown pages.

## Pages

| Page | File |
|---|---|
| Home with the interactive six-look lookbook | `index.html` |
| Shop (filters, sorting, search) | `shop.html` |
| Product details | `product.html?id=<product-id>` |
| Collections | `collections.html` (each links to `shop.html?collection=<id>`) |
| About | `about.html` |
| Shopping bag | `bag.html` |
| Checkout | `checkout.html` |
| Order confirmation | `confirmation.html?ref=<reference>` |
| Contact | `contact.html` |
| Privacy, Terms, Shipping & Returns | `policies.html` |
| Not found | `404.html` |

## Code layout

```
assets/css/site.css      shared design system and page styles
assets/css/lookbook.css  the six-look lookbook
assets/css/home.css      the Work ’26 campaign home page
assets/js/data.js        all product, look and collection data (single source of truth)
assets/js/site.js        header, footer, cart store, quick add, search, image crops, reveals
assets/js/lookbook.js    the lookbook engine
assets/js/home.js        home page motion: loader, hero depth, rail, collections
assets/js/*.js           one script per page (shop, product, bag, checkout, ...)
backup/lookbook-original.html  the original single-screen lookbook, untouched
backup/v2-before-redesign/     the home page files before the Work ’26 campaign redesign
backup/v3-before-fixes/        files before the hero headline, cursor and scrolling fixes
```

## What still needs a backend

This is a **preview store**. Nothing is faked, and the site says so where it matters.

- **Cart:** saved in the browser's `localStorage` (`ff_cart_v1`). It survives refreshes and works across pages.
- **Orders:** checkout validates the form and saves a *demo order* in `localStorage` (`ff_orders_v1`). It is not sent anywhere, and the confirmation page says so. Real orders need an order service (for example a serverless function with a database, or Shopify or Snipcart). Its secret keys must stay on the server, never in these files.
- **Payments:** no payment provider is connected. Cash on delivery appears only as a demo option. To take card payments, connect a provider such as Stripe Checkout through a server-side function.
- **Contact form:** validates input but does not send email. Connect an email or form service (for example Resend, Postmark or Formspree) to deliver messages.
- **Contact details:** the footer and contact page leave room for a real address, phone and email. None have been invented.

## Images

Product and model photographs come from two image sheets hosted on `images.higgs.ai` and are cropped with CSS. The URLs live in `assets/js/data.js`.
