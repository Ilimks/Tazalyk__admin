import { createContext, useContext } from 'react';

export const ModalDirtyContext = createContext<(dirty: boolean) => void>(() => undefined);

export const useModalDirty = () => useContext(ModalDirtyContext);
