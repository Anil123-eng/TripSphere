import Link from 'next/link';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ol className="flex items-center gap-1 text-xs text-slate-500">
          <li><Link href="/" className="hover:text-blue-600 underline">Home</Link></li>
          <li><span className="text-slate-300">/</span></li>
          <li className="text-slate-900 font-medium">About</li>
        </ol>
      </nav>

      <section className="relative bg-gradient-to-b from-blue-50 via-white to-slate-50 py-16 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 relative z-10">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold mb-6 uppercase tracking-wider">
              About TripSphere
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight mb-6">
              Making travel planning simple for everyone
            </h1>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              TripSphere helps travelers find great hotels, compare rooms, and book their stays — all in one place.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:grid lg:grid-cols-2 lg:items-center gap-12">
            <div>
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mb-6">
                <span className="text-xl">✈️</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Our mission</h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                We believe planning a trip should be exciting, not stressful. TripSphere brings together hotel
                discovery, availability, and booking into a single, easy-to-use platform so you can spend less
                time searching and more time traveling.
              </p>
              <p className="text-slate-600 leading-relaxed">
                Whether you're planning a weekend getaway or a long vacation, we're here to help you find the
                right place to stay at the right price.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-900 p-8 text-white">
              <h3 className="text-xl font-bold mb-4">What you can do</h3>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-blue-900 text-xs mt-0.5">1</div>
                  <p>Search and compare hotels by destination, dates, and guests</p>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-blue-900 text-xs mt-0.5">2</div>
                  <p>View room types, amenities, and pricing before you book</p>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-blue-900 text-xs mt-0.5">3</div>
                  <p>Manage your reservations and cancel when needed</p>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-blue-900 text-xs mt-0.5">4</div>
                  <p>Get 24/7 support for your bookings</p>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Core features</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">Everything you need to plan your next trip</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={<span className="text-2xl">🔍</span>}
              title="Hotel Discovery"
              description="Browse properties with photos, ratings, locations, and detailed descriptions."
            />
            <FeatureCard
              icon={<span className="text-2xl">🏨</span>}
              title="Room Selection"
              description="Choose from available room types with clear pricing and availability."
            />
            <FeatureCard
              icon={<span className="text-2xl">📅</span>}
              title="Date Picker"
              description="Select your check-in and check-out dates with validation."
            />
            <FeatureCard
              icon={<span className="text-2xl">💳</span>}
              title="Booking Flow"
              description="Guided booking from room selection to reservation confirmation."
            />
            <FeatureCard
              icon={<span className="text-2xl">📋</span>}
              title="Itinerary"
              description="View your upcoming and past reservations in your traveler account."
            />
            <FeatureCard
              icon={<span className="text-2xl">🎧</span>}
              title="Support"
              description="Access FAQs and contact our support team whenever you need help."
            />
          </div>
        </div>
      </section>

      <section className="py-16 bg-white border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Why TripSphere?</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">Built for travelers, designed for simplicity</p>
          </div>
          <div className="grid lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <FeatureItem title="Simple &amp; clean" description="A beginner-friendly interface that anyone can use." />
              <FeatureItem title="Transparent pricing" description="See the full price breakdown before you confirm." />
              <FeatureItem title="Flexible cancellation" description="Clear cancellation rules so you can book with confidence." />
            </div>
            <div className="space-y-4">
              <FeatureItem title="24/7 support" description="Help whenever you need it, before or during your trip." />
              <FeatureItem title="Your account" description="Manage reservations, holds, and profile in one place." />
              <FeatureItem title="Demo-ready" description="Built as a portfolio project with clean, readable code." />
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-slate-900 text-slate-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white">
              <span className="text-xs">✈️</span>
            </div>
            <span className="font-bold text-white text-lg">TripSphere</span>
          </div>
          <p className="text-sm mb-6 max-w-sm">
            TripSphere is a travel booking platform built as a portfolio project. Contact details and payment
            processing shown on this site are simulated for demonstration purposes only.
          </p>
          <div className="flex gap-6 text-sm">
            <Link href="/" className="hover:text-blue-400 transition">Home</Link>
            <Link href="/hotels" className="hover:text-blue-400 transition">Hotels</Link>
            <Link href="/about" className="hover:text-blue-400 transition">About</Link>
            <Link href="/contact" className="hover:text-blue-400 transition">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 hover:shadow-md transition">
      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 mb-4">
        {icon}
      </div>
      <h3 className="font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
    </div>
  );
}

function FeatureItem({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-5 h-5 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-400 text-xs mt-0.5">
        <span className="text-[10px]">✓</span>
      </div>
      <div>
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
    </div>
  );
}
