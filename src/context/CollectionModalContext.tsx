import React, { createContext, useContext, useState, useCallback } from 'react';

interface CollectionModalContextValue {
  collectionId: string | null;
  openCollectionModal: (id: string) => void;
  closeCollectionModal: () => void;
}

const CollectionModalContext = createContext<CollectionModalContextValue>({
  collectionId: null,
  openCollectionModal: () => {},
  closeCollectionModal: () => {},
});

export const CollectionModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collectionId, setCollectionId] = useState<string | null>(null);

  const openCollectionModal = useCallback((id: string) => {
    setCollectionId(id);
  }, []);

  const closeCollectionModal = useCallback(() => {
    setCollectionId(null);
  }, []);

  return (
    <CollectionModalContext.Provider value={{ collectionId, openCollectionModal, closeCollectionModal }}>
      {children}
    </CollectionModalContext.Provider>
  );
};

export const useCollectionModal = () => useContext(CollectionModalContext);
