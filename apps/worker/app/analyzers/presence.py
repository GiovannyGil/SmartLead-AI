"""Analisis heuristico de HTML para evidencia de presencia digital."""

from __future__ import annotations

import re
from html.parser import HTMLParser
from typing import Any


class _PresenceHtmlParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.lang: str | None = None
        self.title_parts: list[str] = []
        self.in_title = False
        self.meta: dict[str, str] = {}
        self.scripts: list[str] = []
        self.stylesheets: list[str] = []
        self.images: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.forms: list[dict[str, str]] = []
        self.inputs: list[dict[str, str]] = []
        self.labels_count = 0
        self.mailto_count = 0
        self.tel_count = 0
        self.inline_styles: list[str] = []
        self.inline_scripts: list[str] = []
        self.in_script = False
        self.in_style = False
        self.script_buffer: list[str] = []
        self.style_buffer: list[str] = []
        self.h1_count = 0
        self.heading_count = 0
        self.button_count = 0
        self.visible_text: list[str] = []
        self._link_stack: list[dict[str, str]] = []
        self._in_link_text: list[str] = []
        self._in_visible = True

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        attr = {key.lower(): (value or "") for key, value in attrs}
        if tag == "html":
            self.lang = attr.get("lang") or None
        elif tag == "title":
            self.in_title = True
        elif tag == "meta":
            key = (attr.get("name") or attr.get("property") or "").lower()
            if key:
                self.meta[key] = attr.get("content", "")
            if attr.get("charset"):
                self.meta["charset"] = attr.get("charset", "")
        elif tag == "script":
            self.in_script = True
            self.script_buffer = []
            if attr.get("src"):
                self.scripts.append(attr["src"])
            else:
                self.inline_scripts.append("")
        elif tag == "style":
            self.in_style = True
            self.style_buffer = []
        elif tag == "link":
            rel = attr.get("rel", "").lower()
            href = attr.get("href", "")
            if "stylesheet" in rel and href:
                self.stylesheets.append(href)
            elif "icon" in rel and href:
                pass
        elif tag == "img":
            self.images.append(attr)
        elif tag == "a":
            href = attr.get("href", "").strip()
            if href.lower().startswith("mailto:"):
                self.mailto_count += 1
            elif href.lower().startswith("tel:"):
                self.tel_count += 1
            link = {"href": href, "text": "", "aria": attr.get("aria-label", "")}
            self.links.append(link)
            self._link_stack.append(link)
            self._in_link_text = []
        elif tag == "form":
            self.forms.append(attr)
        elif tag in {"input", "textarea", "select"}:
            self.inputs.append({"tag": tag, **attr})
        elif tag == "label":
            self.labels_count += 1
        elif tag == "h1":
            self.h1_count += 1
            self.heading_count += 1
        elif tag in {"h2", "h3", "h4", "h5", "h6"}:
            self.heading_count += 1
        elif tag == "button":
            self.button_count += 1
        elif tag in {"noscript", "template"}:
            self._in_visible = False
        if tag in {"br", "p", "div", "li", "section", "article", "option"}:
            if self._in_visible:
                self.visible_text.append(" ")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag == "title":
            self.in_title = False
        elif tag == "script":
            if self.in_script and self.script_buffer:
                self.inline_scripts[-1] = "".join(self.script_buffer)
            self.in_script = False
            self.script_buffer = []
        elif tag == "style":
            if self.style_buffer:
                self.inline_styles.append("".join(self.style_buffer))
            self.in_style = False
            self.style_buffer = []
        elif tag == "a" and self._link_stack:
            link = self._link_stack.pop()
            link["text"] = " ".join("".join(self._in_link_text).split())[:300]
            if self._link_stack:
                parent = self._link_stack[-1]
                parent["text"] = (parent["text"] + " " + link["text"]).strip()[:300]
            self._in_link_text = []
        elif tag in {"noscript", "template"}:
            self._in_visible = True
        if self._in_visible:
            self.visible_text.append(" ")

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)
        if self.in_script:
            self.script_buffer.append(data)
        if self.in_style:
            self.style_buffer.append(data)
        if self._link_stack:
            self._in_link_text.append(data)
        if self._in_visible:
            self.visible_text.append(data)

    @property
    def title(self) -> str:
        return " ".join("".join(self.title_parts).split())[:300]

    @property
    def text(self) -> str:
        return " ".join("".join(self.visible_text).split())


TECH_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("WordPress", re.compile(r"wp-content|wp-json|wordpress", re.I)),
    ("WooCommerce", re.compile(r"woocommerce", re.I)),
    ("Elementor", re.compile(r"elementor", re.I)),
    ("Wix", re.compile(r"wixstatic|wix\.com|_wixCIDX", re.I)),
    ("Squarespace", re.compile(r"squarespace", re.I)),
    ("Shopify", re.compile(r"cdn\.shopify|myshopify", re.I)),
    ("React", re.compile(r"react(?:-dom)?(?:\.production)?\.min\.js|data-reactroot|__react", re.I)),
    ("Next.js", re.compile(r"__NEXT_DATA__|/_next/static", re.I)),
    ("Vue.js", re.compile(r"vue(?:\.runtime)?(?:\.global)?(?:\.prod)?\.js|data-v-", re.I)),
    ("Angular", re.compile(r"ng-version|angular(?:\.min)?\.js", re.I)),
    ("Bootstrap", re.compile(r"bootstrap(?:\.min)?\.(?:css|js)", re.I)),
    ("jQuery", re.compile(r"jquery(?:-\d[\d.]*)?(?:\.min)?\.js|jQuery\b", re.I)),
    ("Google Analytics", re.compile(r"gtag\(|googletagmanager|google-analytics", re.I)),
    ("Google Tag Manager", re.compile(r"googletagmanager\.com/gtm", re.I)),
    ("Meta Pixel", re.compile(r"connect\.facebook\.net|fbq\(", re.I)),
    ("Cloudflare", re.compile(r"cdnjs\.cloudflare\.com|cloudflare", re.I)),
    ("Tailwind CSS", re.compile(r"tailwind", re.I)),
    ("Font Awesome", re.compile(r"font-awesome|fontawesome", re.I)),
    ("Magento", re.compile(r"magento|mage/cookies", re.I)),
    ("PrestaShop", re.compile(r"prestashop", re.I)),
]


def analyze_html(
    html: str,
    *,
    final_url: str,
    status_code: int,
    content_type: str = "",
    byte_size: int | None = None,
) -> dict[str, Any]:
    parser = _PresenceHtmlParser()
    try:
        parser.feed(html)
        parser.close()
    except Exception:  # pragma: no cover - HTMLParser es tolerante
        pass

    text = parser.text
    lower_text = text.lower()
    lower_html = html.lower()
    haystack = f"{lower_html}\n{lower_text}"
    hrefs = " ".join(link.get("href", "").lower() for link in parser.links)
    link_text = " ".join(link.get("text", "").lower() for link in parser.links)
    combined = f"{lower_text}\n{link_text}\n{hrefs}"

    viewport = parser.meta.get("viewport", "").lower()
    responsive = "width=device-width" in viewport or "initial-scale" in viewport
    has_media_query = "@media" in lower_html or any(
        "@media" in style.lower() for style in parser.inline_styles
    )
    mobile_friendly = responsive or has_media_query

    phone_pattern = re.compile(r"(?:\+?57[\s-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}")
    email_pattern = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
    has_contact_info = bool(
        parser.mailto_count
        or parser.tel_count
        or (re.search(r"contacto|contáctenos|contactenos|escríbenos|escribenos", combined))
        or email_pattern.search(text)
        or phone_pattern.search(text)
    )
    has_forms = bool(parser.forms) or bool(
        any(
            item.get("tag") == "input" and item.get("type", "").lower() == "email"
            for item in parser.inputs
        )
    ) or parser.button_count > 0 and "suscr" in combined

    has_catalog = bool(
        re.search(r"cat[aá]logo|catalog|productos|servicios|nuestro portafolio", combined)
        or re.search(r"/(?:catalogo|catalog|productos|servicios|tienda|shop)\b", hrefs)
    )
    has_online_menu = bool(
        re.search(r"\bmen[uú]\b|\bcarta\b", combined)
        or re.search(r"/(?:menu|menú|carta)\b", hrefs)
    )
    has_reservations = bool(
        re.search(r"reserv(?:a|ar|as|ación|acion)|booking|reservation", combined)
        or re.search(r"/(?:reservas?|reservations?|booking)\b", hrefs)
    )
    has_online_orders = bool(
        re.search(
            r"pedido|pedir|domicilio|ordenar|comprar ahora|carrito|add to cart|checkout",
            combined,
        )
        or re.search(r"/(?:pedidos?|orders?|carrito|cart|checkout)\b", hrefs)
    )

    detected: set[str] = set()
    generator = parser.meta.get("generator", "")
    if generator:
        detected.add(generator.strip()[:60])
    for name, pattern in TECH_PATTERNS:
        if pattern.search(haystack):
            detected.add(name)
    for script in parser.scripts:
        lower = script.lower()
        if "react" in lower:
            detected.add("React")
        if "vue" in lower:
            detected.add("Vue.js")
        if "bootstrap" in lower:
            detected.add("Bootstrap")
        if "jquery" in lower:
            detected.add("jQuery")

    size_bytes = byte_size if byte_size is not None else len(html.encode("utf-8", errors="ignore"))
    script_count = len(parser.scripts) + len([s for s in parser.inline_scripts if s.strip()])
    inline_script_bytes = sum(len(s) for s in parser.inline_scripts)
    img_count = len(parser.images)
    missing_alt = sum(
        1
        for image in parser.images
        if not image.get("alt", "").strip() and not image.get("aria-hidden") == "true"
    )
    stylesheet_count = len(parser.stylesheets)

    # Heuristica determinista de rendimiento (no sustituye Lighthouse).
    performance = 100.0
    performance -= min(25.0, script_count * 1.8)
    performance -= min(15.0, stylesheet_count * 2.0)
    performance -= min(15.0, img_count * 0.5)
    performance -= min(15.0, size_bytes / 80_000)
    performance -= min(10.0, inline_script_bytes / 50_000)
    if not responsive:
        performance -= 10.0
    if not parser.title:
        performance -= 5.0
    performance_score = int(max(0, min(100, round(performance))))

    # Heuristica determinista de accesibilidad (no sustituye auditoria WCAG).
    accessibility = 100.0
    if not parser.lang:
        accessibility -= 10.0
    if not parser.title:
        accessibility -= 10.0
    if parser.h1_count == 0:
        accessibility -= 10.0
    if parser.h1_count > 3:
        accessibility -= 5.0
    if img_count > 0:
        accessibility -= min(25.0, (missing_alt / max(1, img_count)) * 25.0)
    if parser.inputs and parser.labels_count == 0:
        accessibility -= 10.0
    if not responsive:
        accessibility -= 10.0
    accessibility_score = int(max(0, min(100, round(accessibility))))

    evidence = {
        "statusCode": status_code,
        "finalUrl": final_url,
        "contentType": content_type,
        "bytes": size_bytes,
        "title": parser.title or None,
        "metaDescription": parser.meta.get("description") or None,
        "language": parser.lang,
        "viewport": viewport or None,
        "hasMediaQuery": has_media_query,
        "counts": {
            "scripts": script_count,
            "stylesheets": stylesheet_count,
            "images": img_count,
            "imagesWithoutAlt": missing_alt,
            "links": len(parser.links),
            "forms": len(parser.forms),
            "inputs": len(parser.inputs),
            "labels": parser.labels_count,
            "headings": parser.heading_count,
            "h1": parser.h1_count,
            "buttons": parser.button_count,
            "mailto": parser.mailto_count,
            "tel": parser.tel_count,
        },
        "signals": {
            "hasCatalog": has_catalog,
            "hasOnlineMenu": has_online_menu,
            "hasReservations": has_reservations,
            "hasOnlineOrders": has_online_orders,
            "hasContactInfo": has_contact_info,
            "hasForms": has_forms,
        },
        "note": (
            "Puntuaciones heuristicas calculadas a partir del HTML publico; "
            "no sustituyen auditorias especializadas de rendimiento o accesibilidad."
        ),
    }

    return {
        "reachable": True,
        "httpsEnabled": final_url.lower().startswith("https://"),
        "responsive": responsive,
        "mobileFriendly": mobile_friendly,
        "hasContactInfo": has_contact_info,
        "hasForms": has_forms,
        "hasCatalog": has_catalog,
        "hasOnlineMenu": has_online_menu,
        "hasReservations": has_reservations,
        "hasOnlineOrders": has_online_orders,
        "performanceScore": performance_score,
        "accessibilityScore": accessibility_score,
        "detectedTechnologies": sorted(detected)[:20],
        "evidence": evidence,
    }
