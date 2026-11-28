import { Link } from 'react-router-dom';
import { Ghost } from '../components/Ghost.js';
import { Layout } from '../components/Layout.js';

export default function NotFound() {
  return (
    <Layout>
      <section className="flex max-w-2xl items-start gap-4 py-10" aria-labelledby="nf-title">
        <Ghost />
        <div>
          <h1 id="nf-title" className="font-display text-4xl">
            Nothing is buried here.
          </h1>
          <p className="mt-2">This page does not exist.</p>
          <p className="mt-1 text-mist">
            <Link to="/" className="text-candle underline">
              Go back to the start
            </Link>{' '}
            and paste a repository.
          </p>
        </div>
      </section>
    </Layout>
  );
}
