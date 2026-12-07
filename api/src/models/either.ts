export type Either<L, R> =
  | { readonly ok: false; readonly error: L }
  | { readonly ok: true; readonly value: R }

export const ok = <R, L = never>(value: R): Either<L, R> => ({ ok: true, value })
export const err = <L, R = never>(error: L): Either<L, R> => ({ ok: false, error })
