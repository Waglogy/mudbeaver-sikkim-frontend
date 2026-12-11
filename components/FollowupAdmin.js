"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { adminRequest as request } from "@/lib/adminApi"

// Admin: the design follow-up form clients fill in from their follow-up link
// (sent from Client briefs). Sections are the kinds of work a client picks;
// options inside a section are the techniques they choose from. Each can have a
// picture and a short summary that helps the client decide.

const TYPES = ["image/jpeg", "image/png", "image/webp"]

export default function FollowupAdmin({ onUnauthorized }) {
    const [form, setForm] = useState(null)
    // { kind: "section" | "option", id?, sectionId?, sectionTitle?, title, info, image_url, remove_image }
    const [draft, setDraft] = useState(null)
    const [image, setImage] = useState(null)
    const [preview, setPreview] = useState("")
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState("")
    const [error, setError] = useState("")
    const [deleting, setDeleting] = useState(null)
    const editor = useRef(null)

    const fail = useCallback(
        (error) => {
            setError(error.message)
            if (error.status === 401) onUnauthorized?.(error)
        },
        [onUnauthorized],
    )

    const load = useCallback(async () => {
        setError("")
        try {
            setForm(await request("/followup"))
        } catch (error) {
            fail(error)
        }
    }, [fail])

    useEffect(() => {
        load()
    }, [load])

    useEffect(() => {
        if (!image) {
            setPreview("")
            return
        }
        const url = URL.createObjectURL(image)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [image])

    const draftKey = draft && `${draft.kind}-${draft.id || "new"}-${draft.sectionId || ""}`
    useEffect(() => {
        if (draftKey) editor.current?.focus()
    }, [draftKey])

    // Runs one change; every change returns the whole form. Resolves to true on success.
    async function run(action, done) {
        setBusy(true)
        setError("")
        setMessage("")
        try {
            setForm(await action())
            setMessage(done)
            return true
        } catch (error) {
            fail(error)
            return false
        } finally {
            setBusy(false)
        }
    }

    function open(kind, item, section) {
        setDraft({
            kind,
            id: item?.id,
            sectionId: section?.id,
            sectionTitle: section?.title,
            title: item?.title || "",
            info: item?.info || "",
            image_url: item?.image_url || null,
            remove_image: false,
        })
        setImage(null)
        setError("")
        setMessage("")
        setDeleting(null)
    }

    function close() {
        setDraft(null)
        setImage(null)
        setError("")
    }

    function chooseImage(event) {
        const file = event.target.files?.[0]
        setError("")
        if (file && (!TYPES.includes(file.type) || file.size > 8 * 1024 * 1024)) {
            setError("Choose a JPG, PNG, or WebP picture up to 8 MB.")
            event.target.value = ""
            setImage(null)
            return
        }
        setImage(file || null)
    }

    async function save(event) {
        event.preventDefault()
        const data = new FormData()
        data.set("title", draft.title)
        data.set("info", draft.info)
        if (image) data.set("image", image)
        else if (draft.remove_image) data.set("remove_image", "true")
        const path = draft.id
            ? `/followup/${draft.kind}s/${draft.id}`
            : draft.kind === "section"
              ? "/followup/sections"
              : `/followup/sections/${draft.sectionId}/options`
        const saved = await run(
            () => request(path, { method: draft.id ? "PUT" : "POST", body: data }),
            `${draft.title.trim()} saved. Clients see it the next time they open their follow-up link.`,
        )
        if (saved) close()
    }

    // Moves an item one place up or down and saves the whole order
    function move(list, from, to, path) {
        if (to < 0 || to >= list.length) return
        const ids = list.map((item) => item.id)
        ids.splice(to, 0, ids.splice(from, 1)[0])
        run(
            () =>
                request(path, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ids }),
                }),
            `Order saved. ${list[from].title} is now number ${to + 1}.`,
        )
    }

    async function remove(kind, item) {
        const removed = await run(() => request(`/followup/${kind}s/${item.id}`, { method: "DELETE" }), `${item.title} was deleted.`)
        if (!removed) return
        setDeleting(null)
        // Close the editor if it was open on what was just deleted
        if (draft && ((draft.kind === kind && draft.id === item.id) || (kind === "section" && draft.sectionId === item.id))) close()
    }

    const update = (event) =>
        setDraft((value) => ({
            ...value,
            [event.target.name]: event.target.type === "checkbox" ? event.target.checked : event.target.value,
        }))

    function item(kind, entry, index, list, section) {
        const key = `${kind}-${entry.id}`
        const Title = kind === "section" ? "h2" : "h3"
        const orderPath = kind === "section" ? "/followup/sections/order" : `/followup/sections/${section.id}/options/order`
        return (
            <article className="mb-admin__member" key={key}>
                <div className="mb-admin__order" role="group" aria-label={`Position of ${entry.title}`}>
                    <button className="mb-admin__secondary" disabled={busy || index === 0} onClick={() => move(list, index, index - 1, orderPath)} aria-label={`Move ${entry.title} up`}>
                        ↑
                    </button>
                    <span aria-hidden="true">{index + 1}</span>
                    <button className="mb-admin__secondary" disabled={busy || index === list.length - 1} onClick={() => move(list, index, index + 1, orderPath)} aria-label={`Move ${entry.title} down`}>
                        ↓
                    </button>
                </div>
                {entry.image_url ? (
                    <img className="mb-admin__fu-thumb" src={entry.image_url} alt="" />
                ) : (
                    <span className="mb-admin__fu-thumb" aria-hidden="true">No picture</span>
                )}
                <div className="mb-admin__member-info">
                    <Title>{entry.title}</Title>
                    {entry.info && <p className="mb-admin__fu-info">{entry.info}</p>}
                    {kind === "section" && (
                        <small>
                            {entry.options.length
                                ? `${entry.options.length} ${entry.options.length === 1 ? "option" : "options"} for the client to choose from`
                                : "No options: the client just ticks it if they need it"}
                        </small>
                    )}
                </div>
                <div className="mb-admin__actions">
                    {deleting === key ? (
                        <div className="mb-admin__confirm" role="group" aria-label={`Confirm deletion of ${entry.title}`}>
                            <p>
                                Delete {entry.title}
                                {kind === "section" && entry.options.length ? ` and its ${entry.options.length} options` : ""}? Answers clients already sent keep it.
                            </p>
                            <button disabled={busy} className="mb-admin__danger" onClick={() => remove(kind, entry)}>
                                Yes, delete
                            </button>
                            <button disabled={busy} className="mb-admin__secondary" onClick={() => setDeleting(null)}>
                                Keep
                            </button>
                        </div>
                    ) : (
                        <>
                            {kind === "section" && (
                                <button className="mb-admin__secondary" disabled={busy} onClick={() => open("option", null, entry)}>
                                    + Option<span className="mb-admin__sr"> in {entry.title}</span>
                                </button>
                            )}
                            <button className="mb-admin__secondary" disabled={busy} onClick={() => open(kind, entry, section)}>
                                Edit<span className="mb-admin__sr"> {entry.title}</span>
                            </button>
                            <button
                                className="mb-admin__delete"
                                disabled={busy}
                                onClick={() => {
                                    setMessage("")
                                    setDeleting(key)
                                }}
                            >
                                Delete<span className="mb-admin__sr"> {entry.title}</span>
                            </button>
                        </>
                    )}
                </div>
            </article>
        )
    }

    const editorTitle = !draft
        ? ""
        : draft.kind === "section"
          ? draft.id
              ? "Edit section"
              : "New section"
          : draft.id
            ? "Edit option"
            : `New option in ${draft.sectionTitle}`

    return (
        <>
            <div className="mb-admin__intro">
                <div>
                    <p className="mb-admin__eyebrow">CLIENT FOLLOW-UP</p>
                    <h1>Design follow-up.</h1>
                    <p>
                        Build the form clients fill in after their brief: the
                        kinds of work they can pick, the techniques inside
                        each, and a short summary that helps them choose. Send
                        each client their link from Client briefs.
                    </p>
                </div>
                <button disabled={busy} onClick={() => open("section")}>
                    + Add section
                </button>
            </div>

            {draft && (
                <section className="mb-admin__editor" aria-labelledby="followup-editor-title">
                    <h2 id="followup-editor-title" tabIndex={-1} ref={editor}>
                        {editorTitle}
                    </h2>
                    <form onSubmit={save}>
                        <fieldset disabled={busy}>
                            <div className="mb-admin__fields">
                                <label className="mb-admin__wide">
                                    Title
                                    <input
                                        name="title"
                                        value={draft.title}
                                        onChange={update}
                                        required
                                        maxLength={120}
                                        placeholder={draft.kind === "section" ? "Wall work / technique" : "Rammed earth"}
                                    />
                                </label>
                                <label className="mb-admin__wide">
                                    Summary
                                    <textarea name="info" value={draft.info} onChange={update} rows={4} maxLength={1500} />
                                    <small>
                                        {draft.kind === "section"
                                            ? "Optional. A short gist of this kind of work and the techniques the client can choose from."
                                            : "Optional. A short gist of this technique: what it is and why a client might choose it."}
                                    </small>
                                </label>
                                <label className="mb-admin__wide">
                                    Picture
                                    <input key={draftKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} />
                                    <small>Optional. JPG, PNG, or WebP, up to 8 MB. Saved automatically as WebP.</small>
                                </label>
                                {(preview || (draft.image_url && !draft.remove_image)) && (
                                    <img className="mb-admin__preview mb-admin__fu-preview" src={preview || draft.image_url} alt="Selected picture" />
                                )}
                                {draft.image_url && !image && (
                                    <label className="mb-admin__check">
                                        <input type="checkbox" name="remove_image" checked={draft.remove_image} onChange={update} />
                                        Remove the current picture
                                    </label>
                                )}
                            </div>
                            <div className="mb-admin__actions">
                                <button type="submit">{busy ? "Saving…" : "Save"}</button>
                                <button className="mb-admin__secondary" type="button" onClick={close}>
                                    Cancel
                                </button>
                            </div>
                        </fieldset>
                    </form>
                </section>
            )}

            {message && (
                <p className="mb-admin__success" role="status">
                    {message}
                </p>
            )}
            {error && (
                <p className="mb-admin__error" role="alert">
                    {error}{" "}
                    <button className="mb-admin__secondary" disabled={busy} onClick={load}>
                        Refresh form
                    </button>
                </p>
            )}

            {!form ? (
                !error && <p role="status">Loading the form…</p>
            ) : !form.length ? (
                <div className="mb-admin__empty">
                    <h2>No sections yet.</h2>
                    <p>Add the first kind of work clients can choose, like wall work or roofing.</p>
                </div>
            ) : (
                <div className="mb-admin__list">
                    {form.map((section, index) => (
                        <section className="mb-admin__fu-section" key={section.id} aria-label={section.title}>
                            {item("section", section, index, form)}
                            {section.options.length > 0 && (
                                <div className="mb-admin__fu-options">
                                    {section.options.map((option, optionIndex) => item("option", option, optionIndex, section.options, section))}
                                </div>
                            )}
                        </section>
                    ))}
                </div>
            )}
        </>
    )
}
