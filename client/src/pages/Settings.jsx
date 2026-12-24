import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell.jsx';
import { GlowRocker } from '../components/ui/GlowRocker.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function Settings() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <AppShell>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Preferences</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold">Settings</h1>
      <p className="mt-2 max-w-xl text-mist">
        Customize how Krikbuzz Live looks on your device.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <section className="lg:col-span-7">
          <div>
            <h2 className="font-display text-xl font-bold text-cream">Theme mode</h2>
            <p className="mt-1 text-sm text-mist">
              Switch between stadium dark mode and daylight mode.
            </p>
          </div>

          <div className="mt-4 h-64 w-full overflow-hidden rounded-3xl sm:h-72">
            <GlowRocker
              checked={isDark}
              onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              view="iso"
              glowColor="#FB542B"
              lightColor="#FFF4DE"
              darkColor="#0B0B0B"
              labelColor="#ffffff"
              onLabel="DARK"
              offLabel="LIGHT"
              topLabel="NIGHT"
              bottomLabel="DAY"
              ariaLabel="Toggle dark and light mode"
            />
          </div>
        </section>

        <section className="rounded-3xl bg-[#0B0B0B] p-6 text-[#FFF4DE] lg:col-span-5">
          <h2 className="font-display text-xl font-bold text-[#FFF4DE]">The match is live</h2>
          <p className="mt-1 text-sm text-[#FFF4DE]/70">
            Your settings apply in the match centre.
          </p>
          <Link
            to="/matches/demo"
            className="mt-6 block w-full rounded-full bg-lime py-3.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Open match centre
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
