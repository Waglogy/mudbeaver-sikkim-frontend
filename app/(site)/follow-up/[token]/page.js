import BriefNotice from "@/components/BriefNotice"
import FollowupForm from "@/components/FollowupForm"
import PageEnd from "@/components/PageEnd"
import { getFromApi } from "@/lib/api"

// Private design follow-up for a converted client; an admin sends this link
// (emailed or copied from the admin workspace) once the client's brief is in
export const metadata = { title: "Your design follow-up | Mud Beavers Sikkim", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

const EYEBROW = "DESIGN FOLLOW-UP"

export default async function FollowupPage({ params }) {
    const { token } = await params
    const data = /^[a-f0-9]{32}$/.test(token) ? await getFromApi(`/followups/${token}`, null) : null
    const firstName = data?.name.split(/\s+/)[0]
    return <>
        <section className="mb-page-section mb-page-section--soft mb-brief"><div className="mb-container">
            {!data ? <BriefNotice eyebrow={EYEBROW} title="This link isn't working.">The link may be mistyped or no longer active. Please get in touch and we&apos;ll send you a new one.</BriefNotice>
                : data.followup_status === "submitted" ? <BriefNotice eyebrow={EYEBROW} title={`Thank you, ${firstName}!`}>We&apos;ve received your choices. If you need to change anything, contact us and we&apos;ll reopen it for you.</BriefNotice>
                : data.status !== "submitted" ? <BriefNotice eyebrow={EYEBROW} title="Your project brief is open for changes.">Please send your updated brief using the brief link we shared, then open this link again.</BriefNotice>
                : !data.form.length ? <BriefNotice eyebrow={EYEBROW} title="This form isn't ready yet.">We&apos;re still preparing your follow-up questions. Please try again a little later, or get in touch.</BriefNotice>
                : <FollowupForm token={token} firstName={firstName} brief={data.brief} initialForm={data.form} />}
        </div></section>
        <PageEnd />
    </>
}
