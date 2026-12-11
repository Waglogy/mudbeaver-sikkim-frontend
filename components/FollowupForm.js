"use client"

import { useState } from "react"

// Design follow-up on a client's private link (/follow-up/<token>). First the
// details they sent in their brief, to check; "Proceed" opens a step-by-step
// form: the kinds of work they need, one step for each chosen kind that has
// options (with pictures and short summaries), then a review with an optional note.

const DETAILS = [
    ["Name", "name"],
    ["Email", "email"],
    ["Phone", "phone"],
    ["Address", "address"],
    ["Category", "category"],
    ["Site details", "site_details"],
    ["Plot area", "plot_area", "sqft"],
    ["Built-up area", "area", "sqft"],
    ["Budget", "budget", "rupees"],
    ["Services", "services"],
]
const FILE_KINDS = { drawings: "Drawing", site_photos: "Site photo", references: "Reference image" }

const format = (value, type) =>
    type === "sqft"
        ? `${Number(value).toLocaleString("en-IN")} sq ft`
        : type === "rupees"
          ? `₹${Number(value).toLocaleString("en-IN")}`
          : value

const TIPS = {
    work: "Pick every kind of work you'd like us to plan for you. 🧱",
    section: "Choose what you like for this part. Not sure? That's fine, we'll advise you.",
    review: "Almost there! Check your choices and add anything else we should know. 🌱",
}

function Preview({ brief, firstName, onProceed }) {
    return (
        <div className="mb-modal__panel mb-brief__panel mb-followup__preview">
            <p className="mb-section-eyebrow">DESIGN FOLLOW-UP</p>
            <h2>Hi {firstName}, here&apos;s what you told us.</h2>
            <p className="mb-followup__lead">
                Check the details from your project brief. Next, you&apos;ll
                choose the work you need and the building techniques you
                prefer.
            </p>
            <dl className="mb-followup__details">
                {DETAILS.filter(([, key]) => brief[key]).map(([label, key, type]) => (
                    <div key={key}>
                        <dt>{label}</dt>
                        <dd>{format(brief[key], type)}</dd>
                    </div>
                ))}
            </dl>
            {brief.message && (
                <div className="mb-followup__message">
                    <p className="mb-followup__label">Project description</p>
                    <p>{brief.message}</p>
                </div>
            )}
            {brief.files.length > 0 && (
                <div className="mb-followup__files">
                    <p className="mb-followup__label">Files you sent</p>
                    <ul>
                        {brief.files.map((file, index) => (
                            <li key={index}>
                                {FILE_KINDS[file.kind] || "File"}: {file.name}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <div className="mb-followup__actions">
                <p>
                    Something not right? <a href="/contact">Contact us</a> and
                    we&apos;ll update it.
                </p>
                <button type="button" className="mb-btn mb-btn--primary" onClick={onProceed}>
                    Proceed <i className="bi bi-arrow-right" aria-hidden="true"></i>
                </button>
            </div>
        </div>
    )
}

// A picture card that works as a checkbox
function Card({ title, info, image, icon = "fa-hammer", checked, onChange, clamp = false }) {
    return (
        <label className={`mb-followup__card${checked ? " is-selected" : ""}`}>
            <input className="mb-followup__input" type="checkbox" checked={checked} onChange={onChange} />
            <span className="mb-followup__picture" aria-hidden="true">
                {image ? <img src={image} alt="" loading="lazy" /> : <i className={`fas ${icon}`}></i>}
            </span>
            <span className="mb-followup__check" aria-hidden="true">
                <i className="fas fa-check"></i>
            </span>
            <span className="mb-followup__title">{title}</span>
            {info && <span className={`mb-followup__info${clamp ? " is-clamped" : ""}`}>{info}</span>}
        </label>
    )
}

export default function FollowupForm({ token, firstName, brief, initialForm }) {
    const [started, setStarted] = useState(false)
    const [form, setForm] = useState(initialForm)
    // Chosen sections, and for each one with options: its chosen option ids, or "advise"
    const [chosen, setChosen] = useState([])
    const [choices, setChoices] = useState({})
    const [note, setNote] = useState("")
    const [step, setStep] = useState(0)
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)
    const [done, setDone] = useState("")

    const picked = form.filter((section) => chosen.includes(section.id))
    const steps = [
        { key: "work", title: "What you need" },
        ...picked.filter((section) => section.options.length).map((section) => ({ key: "section", title: section.title, section })),
        { key: "review", title: "Review & send" },
    ]
    const current = steps[Math.min(step, steps.length - 1)]

    const goTo = (index) => {
        setError("")
        setStep(index)
        // Bring the new step's heading into view and focus
        requestAnimationFrame(() => document.getElementById("followup-step")?.focus())
    }

    function toggleSection(id) {
        setError("")
        setChosen((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]))
    }

    function toggleOption(sectionId, optionId) {
        setError("")
        setChoices((all) => {
            const list = Array.isArray(all[sectionId]) ? all[sectionId] : []
            return { ...all, [sectionId]: list.includes(optionId) ? list.filter((id) => id !== optionId) : [...list, optionId] }
        })
    }

    function toggleAdvise(sectionId) {
        setError("")
        setChoices((all) => ({ ...all, [sectionId]: all[sectionId] === "advise" ? [] : "advise" }))
    }

    const answered = (section) => choices[section.id] === "advise" || choices[section.id]?.length > 0

    function next() {
        if (current.key === "work" && !picked.length) return setError("Choose at least one kind of work.")
        if (current.key === "section" && !answered(current.section))
            return setError("Choose at least one option, or “Not sure yet”.")
        goTo(step + 1)
    }

    const summary = (section) =>
        !section.options.length
            ? "Needed"
            : choices[section.id] === "advise"
              ? "Not sure yet, help me choose"
              : section.options
                    .filter((option) => (choices[section.id] || []).includes(option.id))
                    .map((option) => option.title)
                    .join(", ")

    // The form changed while the client was filling it in: keep what still exists
    function refresh(fresh) {
        const sections = new Map(fresh.map((section) => [section.id, section]))
        setForm(fresh)
        setChosen((list) => list.filter((id) => sections.has(id)))
        setChoices((all) =>
            Object.fromEntries(
                Object.entries(all)
                    .filter(([id]) => sections.has(Number(id)))
                    .map(([id, value]) => [
                        id,
                        value === "advise"
                            ? value
                            : value.filter((optionId) => sections.get(Number(id)).options.some((option) => option.id === optionId)),
                    ]),
            ),
        )
        setStep(0)
    }

    async function send(event) {
        event.preventDefault()
        if (current.key !== "review" || sending) return
        setSending(true)
        setError("")
        const sections = picked.map((section) => ({
            id: section.id,
            options: Array.isArray(choices[section.id]) ? choices[section.id] : [],
        }))
        try {
            const res = await fetch(`/api/followups/${token}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sections, note }),
            })
            const data = await res.json().catch(() => ({}))
            if (res.ok) return setDone(data.message || "Thank you! We've received your choices.")
            if (data.form) refresh(data.form)
            setError(data.message || "Something broke! Please try again.")
        } catch {
            setError("Unable to reach the server. Please try again later.")
        } finally {
            setSending(false)
        }
    }

    if (!started)
        return (
            <Preview
                brief={brief}
                firstName={firstName}
                onProceed={() => {
                    setStarted(true)
                    goTo(0)
                }}
            />
        )

    const tip = done ? "Thank you! Talk to you soon. 🌱" : TIPS[current.key]
    const stepState = (index) => (done || index < step ? "is-done" : index === step ? "is-active" : "")

    return (
        <div className="mb-modal__panel mb-brief__panel">
            <div className="mb-wizard">
                <aside className="mb-wizard__aside">
                    <span className="mb-wizard__bar" aria-hidden="true"></span>
                    <h2 className="mb-wizard__title">Let&apos;s plan your build, {firstName}.</h2>
                    <ol className="mb-wizard__steps">
                        {steps.map(({ title }, index) => (
                            <li key={`${index}-${title}`} className={stepState(index)} aria-current={index === step && !done ? "step" : undefined}>
                                <span className="mb-wizard__dot">
                                    {stepState(index) === "is-done" ? <i className="fas fa-check" aria-hidden="true"></i> : index + 1}
                                </span>
                                <span className="mb-wizard__step-title">{title}</span>
                            </li>
                        ))}
                    </ol>
                    <div className="mb-guide" aria-live="polite">
                        <p className="mb-guide__bubble" key={tip}>{tip}</p>
                        <img className="mb-guide__beaver" src="/img/beaver/beaver-talker.webp" alt="" width="216" height="240" />
                    </div>
                </aside>

                <div className="mb-wizard__main">
                    {done ? (
                        <div className="mb-wizard__done">
                            <span className="mb-wizard__done-art" aria-hidden="true">
                                <img src="/img/beaver/beaver-builder.webp" alt="" width="144" height="240" />
                                <span className="mb-wizard__done-check"><i className="fas fa-check"></i></span>
                            </span>
                            <h3 tabIndex={-1} ref={(el) => el?.focus()}>{done}</h3>
                            <p>Our team will go through your choices and get in touch to talk about the design.</p>
                        </div>
                    ) : (
                        <form onSubmit={send}>
                            <p className="mb-wizard__count">Step {step + 1} of {steps.length}</p>
                            <fieldset key={`${step}-${current.title}`}>
                                <legend id="followup-step" className="mb-wizard__legend" tabIndex={-1}>
                                    {current.key === "work" ? "What do you need?" : current.key === "review" ? "Review & send" : current.title}
                                </legend>

                                {current.key === "work" && (
                                    <>
                                        <p className="mb-followup__hint">Choose every kind of work your project needs.</p>
                                        <div className="mb-followup__grid">
                                            {form.map((section) => (
                                                <Card
                                                    key={section.id}
                                                    title={section.title}
                                                    info={section.info}
                                                    image={section.image_url}
                                                    clamp
                                                    checked={chosen.includes(section.id)}
                                                    onChange={() => toggleSection(section.id)}
                                                />
                                            ))}
                                        </div>
                                    </>
                                )}

                                {current.key === "section" && (
                                    <>
                                        {current.section.info && <p className="mb-followup__about">{current.section.info}</p>}
                                        <div className="mb-followup__grid">
                                            {current.section.options.map((option) => (
                                                <Card
                                                    key={option.id}
                                                    title={option.title}
                                                    info={option.info}
                                                    image={option.image_url}
                                                    checked={Array.isArray(choices[current.section.id]) && choices[current.section.id].includes(option.id)}
                                                    onChange={() => toggleOption(current.section.id, option.id)}
                                                />
                                            ))}
                                            <Card
                                                title="Not sure yet"
                                                info="Help me choose: we'll suggest what suits your site and budget."
                                                icon="fa-question"
                                                checked={choices[current.section.id] === "advise"}
                                                onChange={() => toggleAdvise(current.section.id)}
                                            />
                                        </div>
                                    </>
                                )}

                                {current.key === "review" && (
                                    <>
                                        <ul className="mb-followup__review">
                                            {picked.map((section) => (
                                                <li key={section.id}>
                                                    <strong>{section.title}</strong>
                                                    <span>{summary(section)}</span>
                                                </li>
                                            ))}
                                        </ul>
                                        <label className="mb-followup__note" htmlFor="followup-note">
                                            Anything else we should know? (optional)
                                        </label>
                                        <textarea
                                            id="followup-note"
                                            className="mb-input"
                                            rows="4"
                                            maxLength={2000}
                                            value={note}
                                            onChange={(event) => setNote(event.target.value)}
                                        ></textarea>
                                    </>
                                )}
                            </fieldset>

                            {error && <p className="mb-followup__error" role="alert">{error}</p>}

                            <div className="mb-wizard__nav">
                                {step > 0 && (
                                    <button type="button" className="mb-btn mb-btn--outline" onClick={() => goTo(step - 1)}>
                                        <i className="bi bi-arrow-left" aria-hidden="true"></i>
                                        Back
                                    </button>
                                )}
                                {current.key === "review" ? (
                                    <button type="submit" className="mb-btn mb-btn--primary mb-wizard__next" disabled={sending}>
                                        {sending ? "Sending…" : "Send"}
                                        <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                    </button>
                                ) : (
                                    <button type="button" className="mb-btn mb-btn--primary mb-wizard__next" onClick={next}>
                                        Next
                                        <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                    </button>
                                )}
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
