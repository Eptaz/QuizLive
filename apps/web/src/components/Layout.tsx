import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Logo } from './Logo';

/** Mise en page des écrans de gestion (fond clair). Les écrans de jeu ont leur propre fond. */
export function Layout() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <Logo />
        <nav>
          <NavLink
            to="/quizzes"
            className={({ isActive }) =>
              `rounded-full px-4 py-2 font-semibold ${isActive ? 'bg-ink text-white' : 'hover:bg-line'}`
            }
          >
            Mes quiz
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-32">
        <Outlet />
      </main>
    </div>
  );
}

/** Mise en page plein écran des écrans de jeu (fond « scène »). */
export function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="on-stage flex min-h-dvh flex-col bg-stage text-white">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Logo onStage />
      </header>
      <main className="flex flex-1 flex-col px-5 pb-8 sm:px-8">{children}</main>
    </div>
  );
}
