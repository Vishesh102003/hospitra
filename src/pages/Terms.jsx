import { motion } from 'framer-motion';
import { fadeUp } from '../utils/motionTokens';

function Section({ title, children }) {
  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      className="mt-8"
    >
      <h2 className="font-serif text-2xl font-bold text-slate-900 mb-3">{title}</h2>
      <div className="text-sm text-slate-600 leading-relaxed space-y-2">{children}</div>
    </motion.section>
  );
}

export default function Terms() {
  return (
    <main className="max-w-3xl mx-auto px-6 pt-28 pb-20">
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
        Interim draft — pending legal counsel ratification. Not yet a final legal document.
      </motion.div>

      <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="font-serif text-4xl font-bold text-slate-900 mb-3">Terms of Service</motion.h1>
      <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="text-slate-600">
        These terms govern your use of Hospitra. By using the platform you agree to them. Final terms will be issued by
        our legal counsel before launch.
      </motion.p>

      <Section title="What Hospitra is">
        <p>
          Hospitra is a healthcare marketplace that helps you discover and book verified hospitals, clinics, diagnostic
          centres and emergency services. Hospitra is not a healthcare provider and does not give medical advice — care
          is delivered by the independent providers listed on the platform.
        </p>
      </Section>

      <Section title="Your account">
        <p>You are responsible for the accuracy of the information you provide and for keeping your login credentials secure. Provider and corporate accounts are provisioned by Hospitra and are subject to verification.</p>
      </Section>

      <Section title="Bookings & payments">
        <p>Bookings are requests to the chosen provider and are confirmed subject to the provider's availability. Where online payment is enabled, it is processed by our payment partner; refunds follow the cancellation policy shown at booking.</p>
      </Section>

      <Section title="Emergencies">
        <p>Hospitra's emergency and ambulance features assist discovery and coordination but are not a substitute for calling local emergency services. In a life-threatening emergency, call your local emergency number first.</p>
      </Section>

      <Section title="Liability & changes">
        <p>The platform is provided “as is” while in active development. We may update these terms; material changes will be notified in-app. Continued use after a change means you accept the updated terms.</p>
      </Section>

      <Section title="Contact">
        <p>Questions about these terms? Email <a href="mailto:support@hospitra.com" className="text-primary-700 font-semibold hover:underline">support@hospitra.com</a>.</p>
      </Section>
    </main>
  );
}
