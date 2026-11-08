export type Result<T, E> = { _tag: "ok"; valor: T } | { _tag: "erro"; erro: E };

export const ok = <T>(valor: T): Result<T, never> => ({ _tag: "ok", valor });
export const erro = <E>(e: E): Result<never, E> => ({ _tag: "erro", erro: e });
