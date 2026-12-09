import React, { createContext, useContext, useState, useCallback } from 'react';

interface ModalTarget {
  id: string;
  type: 'movie' | 'tv';
  autoPlay?: boolean;
}

interface DetailsModalContextValue {
  target: ModalTarget | null;
  openModal: (id: string, type: 'movie' | 'tv', autoPlay?: boolean) => void;
  closeModal: () => void;
}

const DetailsModalContext = createContext<DetailsModalContextValue>({
  target: null,
  openModal: () => {},
  closeModal: () => {},
});

export const DetailsModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [target, setTarget] = useState<ModalTarget | null>(null);

  const openModal = useCallback((id: string, type: 'movie' | 'tv', autoPlay = false) => {
    setTarget({ id, type, autoPlay });
  }, []);

  const closeModal = useCallback(() => {
    setTarget(null);
  }, []);

  return (
    <DetailsModalContext.Provider value={{ target, openModal, closeModal }}>
      {children}
    </DetailsModalContext.Provider>
  );
};

export const useDetailsModal = () => useContext(DetailsModalContext);
