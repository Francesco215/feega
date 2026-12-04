import { describe, expect, it, vi } from 'vitest';
import { CloudAction, CloudSignIn, ToHost } from '../../../../inspect/src/messages';
import { SignIn } from './account';
import { cloudStateOf, onCloudAction } from './cloud-actions';

const EDITOR = {};
const asked = (action: CloudAction, source: unknown = EDITOR) => ({ source, data: { kind: ToHost.CloudAction, action } }) as unknown as MessageEvent;

function table() {
  return Object.fromEntries(Object.values(CloudAction).map((action) => [action, vi.fn()])) as Record<CloudAction, ReturnType<typeof vi.fn>>;
}

describe('onCloudAction', () => {
  it('runs the handler of the action the editor asked for', () => {
    const handlers = table();

    onCloudAction(() => EDITOR as Window, handlers)(asked(CloudAction.DownloadPatch));

    expect(handlers[CloudAction.DownloadPatch]).toHaveBeenCalledOnce();
    expect(handlers[CloudAction.LocalAgent]).not.toHaveBeenCalled();
  });

  it('ignores a message that does not come from the editor', () => {
    const handlers = table();

    onCloudAction(() => EDITOR as Window, handlers)(asked(CloudAction.Projects, {}));

    expect(handlers[CloudAction.Projects]).not.toHaveBeenCalled();
  });

  it('ignores other message kinds and unknown actions', () => {
    const handlers = table();
    const listener = onCloudAction(() => EDITOR as Window, handlers);

    listener({ source: EDITOR, data: { kind: 'selected' } } as unknown as MessageEvent);
    listener({ source: EDITOR, data: { kind: ToHost.CloudAction, action: 'nope' } } as unknown as MessageEvent);

    Object.values(handlers).forEach((handler) => expect(handler).not.toHaveBeenCalled());
  });
});

describe('cloudStateOf', () => {
  it('turns the account into the signed-in state with the login', () => {
    expect(cloudStateOf({ account: { signIn: SignIn.SignedIn, login: 'ada' }, ready: true })).toEqual({ signIn: CloudSignIn.SignedIn, login: 'ada', ready: true, refused: undefined, pullRequest: undefined });
  });

  it('keeps the refusal and the pull request', () => {
    const state = cloudStateOf({ account: { signIn: SignIn.SignedOut }, ready: false, refused: 'private', pullRequest: 'u' });

    expect(state).toMatchObject({ signIn: CloudSignIn.SignedOut, refused: 'private', pullRequest: 'u', ready: false });
  });
});
