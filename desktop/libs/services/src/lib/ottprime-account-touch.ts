type Listener = () => void;
const listeners = new Set<Listener>();

/** Lets the account sync notice a favorite change that does not touch the playlist document. */
export function onOTTPrimeAccountTouch(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function notifyOTTPrimeAccountTouch(): void {
    for (const listener of listeners) listener();
}
