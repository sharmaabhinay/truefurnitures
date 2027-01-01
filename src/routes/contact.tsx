import { createFileRoute } from "@tanstack/react-router";
import { canonicalLink, ogUrl } from "@/lib/site-url";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { contactSchema, REQUEST_LABELS, type ContactRequest } from "@/lib/contact-request";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { submitContactRequest } from "@/lib/contact.functions";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — True Furniture's" },
      { name: "description", content: "Speak with a design consultant. WhatsApp, email or visit our showrooms in Indore and Ujjain." },
      { property: "og:title", content: "Contact — True Furniture's" },
      { property: "og:description", content: "Speak with a design consultant in Indore or Ujjain." },
      ogUrl("/contact"),
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink("/contact")],
  }),
  component: Contact,
});

function Contact() {
  const emptyForm: ContactRequest = { full_name: "", phone: "", email: "", message: "", request_type: "consultation", trap: "" };
  const [form, setForm] = useState<ContactRequest>(emptyForm);
  const sendRequest = useServerFn(submitContactRequest);
  const mutation = useMutation({ mutationFn: sendRequest });
  const saving = mutation.isPending;
  const [done, setDone] = useState(false);
  const set = <K extends keyof ContactRequest>(k: K, v: ContactRequest[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.full_name.trim()) return toast.error("Please add your name");
    if (!/^[0-9+\-\s]{8,20}$/.test(form.phone.trim())) return toast.error("Please add a valid phone number");
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) return toast.error("Please check your request details and email address");
    try {
      await mutation.mutateAsync({ data: parsed.data });
      setDone(true);
      setForm(emptyForm);
      toast.success("Request received — our team will get in touch");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send your request");
    }
  };

  return (
    <div className="min-h-screen bg-[color:var(--brand-cream)] text-[color:var(--brand-dark)]">
      <SiteHeader />
      <section className="px-6 md:px-10 py-20 md:py-28 max-w-5xl mx-auto grid md:grid-cols-2 gap-16">
        <div>
          <span className="text-[color:var(--brand-accent)] font-semibold tracking-[0.3em] uppercase text-xs">Contact</span>
          <h1 className="text-5xl md:text-6xl font-display mt-6 leading-[0.95]">Let&apos;s <span className="italic">talk</span>.</h1>
          <p className="mt-8 text-[color:var(--brand-dark)]/70 font-light leading-relaxed max-w-md">
            Every commission begins with a conversation. Reach us on WhatsApp for the fastest response, or send us the details of your project.
          </p>
          <div className="mt-12 space-y-8">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[color:var(--brand-dark)]/40">WhatsApp</p>
              <a href="https://wa.me/917773896496" className="text-lg font-display hover:text-[color:var(--brand-accent)]">+91 77738 96496</a>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[color:var(--brand-dark)]/40">Phone</p>
              <a href="tel:+917773896496" className="text-lg font-display hover:text-[color:var(--brand-accent)]">+91 77738 96496</a>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[color:var(--brand-dark)]/40">Email</p>
              <a href="mailto:hello@truefurnitures.in" className="text-lg font-display hover:text-[color:var(--brand-accent)]">hello@truefurnitures.in</a>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[color:var(--brand-dark)]/40">Studio Hours</p>
              <p className="text-lg font-display">Mon–Sat · 10:00 AM – 8:00 PM</p>
            </div>
          </div>
        </div>
        {done ? (
          <div className="bg-white p-8 md:p-10 border border-[color:var(--brand-dark)]/10 flex flex-col items-center justify-center text-center animate-fade-up">
            <h2 className="font-display text-3xl">Thank you</h2>
            <p className="mt-3 text-sm text-[color:var(--brand-dark)]/70">Your request has reached our design team. We will get in touch using the details you provided.</p>
            <button onClick={() => setDone(false)} className="mt-8 px-6 py-3 border border-[color:var(--brand-dark)]/20 text-[10px] font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] hover:text-white transition-colors cursor-pointer">
              Send another request
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="bg-white p-8 md:p-10 space-y-5 border border-[color:var(--brand-dark)]/10">
            <div>
              <label htmlFor="request-type" className="text-[10px] font-black uppercase tracking-widest block mb-2">How can we help?</label>
              <select id="request-type" value={form.request_type} onChange={(e) => set("request_type", contactSchema.shape.request_type.parse(e.target.value))} className="w-full min-w-0 border-b border-[color:var(--brand-dark)]/20 pb-2 bg-transparent">
                {Object.entries(REQUEST_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div hidden aria-hidden="true">
              <label htmlFor="request-website">Leave this empty</label>
              <input id="request-website" name="website" tabIndex={-1} autoComplete="off" value={form.trap} onChange={(e) => set("trap", e.target.value)} />
            </div>
            <div>
              <label htmlFor="request-name" className="text-[10px] font-black uppercase tracking-widest block mb-2">Your Name</label>
              <input id="request-name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={120} type="text" className="w-full border-b border-[color:var(--brand-dark)]/20 pb-2 focus:outline-none focus:border-[color:var(--brand-accent)] bg-transparent" />
            </div>
            <div>
              <label htmlFor="request-phone" className="text-[10px] font-black uppercase tracking-widest block mb-2">Phone</label>
              <input id="request-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={20} type="tel" className="w-full border-b border-[color:var(--brand-dark)]/20 pb-2 focus:outline-none focus:border-[color:var(--brand-accent)] bg-transparent" />
            </div>
            <div>
              <label htmlFor="request-email" className="text-[10px] font-black uppercase tracking-widest block mb-2">Email (optional)</label>
              <input id="request-email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={200} type="email" className="w-full border-b border-[color:var(--brand-dark)]/20 pb-2 focus:outline-none focus:border-[color:var(--brand-accent)] bg-transparent" />
            </div>
            <div>
              <label htmlFor="request-message" className="text-[10px] font-black uppercase tracking-widest block mb-2">Message</label>
              <textarea id="request-message" value={form.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} rows={4} className="w-full border-b border-[color:var(--brand-dark)]/20 pb-2 focus:outline-none focus:border-[color:var(--brand-accent)] bg-transparent resize-none" />
            </div>
            <button type="submit" disabled={saving} className="w-full mt-4 px-6 py-4 bg-[color:var(--brand-dark)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-accent)] disabled:opacity-60 transition-colors cursor-pointer active:scale-[0.99]">
              {saving ? "Sending…" : "Send Request"}
            </button>
            <p className="text-[10px] text-[color:var(--brand-dark)]/40 text-center">Request free fabric or leather samples, a free in-home consultation, or both.</p>
          </form>
        )}
      </section>
      <SiteFooter />
    </div>
  );
}
