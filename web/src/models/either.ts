export type Either<V, E> = { ok: true; value: V } | { ok: false; error: E }

export const ok = <V>(value: V): Either<V, never> => ({ ok: true, value })
export const err = <E>(error: E): Either<never, E> => ({ ok: false, error })
