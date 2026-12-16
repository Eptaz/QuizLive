import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="pt-16">
      <h1 className="text-4xl font-extrabold">Cette page n'existe pas.</h1>
      <p className="mt-2 text-muted">Le lien est peut-être incomplet.</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-ink px-5 py-3 font-bold text-white">
        Retour à l'accueil
      </Link>
    </div>
  );
}
