import { getCatalog } from '../../lib/catalog';
import { githubSession, githubSubmissionToken } from '../../lib/github-auth';
import { GitHubRequestError, githubRequest, openThemePullRequest } from '../../lib/github-theme-pr';
import { isSameOrigin, JSONRequestError, readJSON } from '../../lib/json-request';
import { rateLimit } from '../../lib/rate-limit';
import { githubLoginPattern, prepareThemePackage, submissionMaxBytes } from '../../lib/theme-format.mjs';

const failure = (error, status, details = {}) => Response.json({ error, ...details }, { status });

export async function POST(request) {
  if (!isSameOrigin(request)) return failure('Invalid request origin.', 403);
  const session = await githubSession();
  if (!session) return failure('Sign in with GitHub to submit a theme.', 401);
  const limited = await rateLimit('submission', 'github:' + session.githubId).catch(() =>
    failure('Submissions are temporarily unavailable. Try again shortly.', 503));
  if (limited) return limited;

  let fields;
  try {
    fields = await readJSON(request, submissionMaxBytes * 2, 'Theme packages must fit within 250 KB.');
    prepareThemePackage(fields, { name: 'Contributor', github: 'contributor', githubId: session.githubId });
  } catch (error) {
    return failure(error.message, error instanceof JSONRequestError ? error.status : 400);
  }

  const token = await githubSubmissionToken(request);
  if (!token) return failure('Allow GitHub access to open a pull request from your account.', 403, { needsPermission: true });
  try {
    const profile = await githubRequest(token, '/user');
    if (String(profile.id) !== session.githubId || !githubLoginPattern.test(profile.login || '')) {
      return failure('Reconnect the GitHub account you signed in with.', 403, { needsPermission: true });
    }
    const author = { name: profile.name?.trim().slice(0, 80).trimEnd() || profile.login, github: profile.login, githubId: session.githubId };
    const prepared = prepareThemePackage(fields, author);
    if ((await getCatalog()).some(theme => theme.slug === prepared.slug)) {
      return failure('That theme ID is already in the collection. Choose a new ID in your JSON.', 409);
    }
    const pullRequest = await openThemePullRequest(token, profile.login, prepared);
    if (!pullRequest) return failure('GitHub is preparing your fork. Try again in a moment.', 202);
    return Response.json({ pullRequest }, { status: 201 });
  } catch (error) {
    if (error instanceof GitHubRequestError && error.status === 401) {
      return failure('GitHub access expired. Reconnect to submit your theme.', 403, { needsPermission: true });
    }
    return failure('GitHub could not open the pull request. Try again in a moment.', 502);
  }
}
