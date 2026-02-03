import Link from 'next/link';
import { Play, Zap, Globe, Shield } from 'lucide-react';

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* Navigation */}
      <nav className="border-b border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <Play className="w-4 h-4" />
            </div>
            <span className="text-xl font-bold">MultiStream Pro</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/auth/login"
              className="px-4 py-2 text-sm hover:text-primary-400 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/auth/register"
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg text-sm font-medium transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            Stream Everywhere,
            <br />
            <span className="text-primary-400">All at Once</span>
          </h1>
          <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
            Broadcast your content to YouTube, Twitch, Rumble, and Facebook
            simultaneously from a single stream. No extra bandwidth needed.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/auth/register"
              className="px-8 py-3 bg-primary-600 hover:bg-primary-700 rounded-lg font-medium transition-colors"
            >
              Start Streaming Free
            </Link>
            <Link
              href="#features"
              className="px-8 py-3 border border-white/20 hover:border-white/40 rounded-lg font-medium transition-colors"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-6 bg-dark-900/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            Why MultiStream Pro?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<Zap className="w-6 h-6" />}
              title="One Stream, Many Platforms"
              description="Send your stream to us once, and we distribute it to all your platforms. No extra upload bandwidth required."
            />
            <FeatureCard
              icon={<Globe className="w-6 h-6" />}
              title="Reach Everyone"
              description="YouTube, Twitch, Rumble, Facebook - stream to all major platforms and reach your entire audience."
            />
            <FeatureCard
              icon={<Shield className="w-6 h-6" />}
              title="Self-Hosted Option"
              description="Run on your own servers for complete control over your streaming infrastructure."
            />
          </div>
        </div>
      </section>

      {/* Supported Platforms */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-8">Supported Platforms</h2>
          <div className="flex flex-wrap items-center justify-center gap-8">
            <PlatformBadge name="YouTube" color="text-red-500" />
            <PlatformBadge name="Twitch" color="text-purple-500" />
            <PlatformBadge name="Rumble" color="text-green-500" />
            <PlatformBadge name="Facebook" color="text-blue-500" />
          </div>
          <p className="mt-8 text-gray-400">
            More platforms coming soon: TikTok, LinkedIn, Kick, and more
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 bg-gradient-to-b from-primary-950/50 to-transparent">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Multistream?</h2>
          <p className="text-gray-400 mb-8">
            Start streaming to multiple platforms today. Free tier includes 2
            destinations.
          </p>
          <Link
            href="/auth/register"
            className="inline-block px-8 py-3 bg-primary-600 hover:bg-primary-700 rounded-lg font-medium transition-colors"
          >
            Create Free Account
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-primary-600 rounded flex items-center justify-center">
              <Play className="w-3 h-3" />
            </div>
            <span className="font-bold">MultiStream Pro</span>
          </div>
          <p className="text-sm text-gray-500">
            Built to replace Restream.io
          </p>
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 bg-dark-800/50 rounded-xl border border-white/5">
      <div className="w-12 h-12 bg-primary-600/20 rounded-lg flex items-center justify-center text-primary-400 mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-gray-400">{description}</p>
    </div>
  );
}

function PlatformBadge({ name, color }: { name: string; color: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-dark-800/50 rounded-lg border border-white/5">
      <span className={`text-2xl font-bold ${color}`}>
        {name.charAt(0)}
      </span>
      <span className="font-medium">{name}</span>
    </div>
  );
}
