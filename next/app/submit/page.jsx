import { SubmitTheme } from './submit-theme';
import { githubSession, githubSignInAvailable } from '../lib/github-auth';
import { cn, container, eyebrow } from '../lib/cn';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Submit a theme',
  description: 'Submit your T3 Code theme JSON for review.',
};

export default async function SubmitPage() {
  const session = await githubSession();
  return (
    <main id="main" className={cn(container, 'submit-page pb-20 pt-10 sm:pt-16')}>
      <header className="submit-intro mb-8 max-w-2xl">
        <p className={eyebrow}>Share</p>
        <h1 className="mt-2 text-[36px] font-semibold leading-[1.05] tracking-[-0.045em] sm:text-[48px]">Submit a <span className="font-serif font-normal italic">theme</span></h1>
        <p className="mt-3 text-base text-muted">{session ? 'Paste or upload your theme JSON to submit it for review.' : 'Sign in with GitHub to submit a theme.'}</p>
      </header>
      <SubmitTheme session={session} canSignIn={githubSignInAvailable} />
    </main>
  );
}
