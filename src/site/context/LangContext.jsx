import { createContext, useContext } from "react";

export const LangCtx = createContext(null);
export const useLang = () => useContext(LangCtx);
