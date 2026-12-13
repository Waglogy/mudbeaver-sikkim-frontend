// Message on a client's private brief or follow-up page (thank you, link not working, ...)
export default function BriefNotice({ eyebrow = "PROJECT BRIEF", title, children }) {
    return <div className="mb-intern-closed"><img className="mb-intern-closed__beaver" src="/img/beaver/beaver-builder.webp" alt="" width="144" height="240" /><p className="mb-section-eyebrow">{eyebrow}</p><h2>{title}</h2><p>{children}</p><div className="mb-intern-closed__actions"><a className="mb-btn mb-btn--primary" href="/contact">Contact us <i className="bi bi-arrow-up-right" aria-hidden="true"></i></a></div></div>
}
