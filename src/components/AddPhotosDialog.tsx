import { useState } from 'react';
import type { MomentoFoto } from '../types';
import { DiscardChangesDialog } from './DiscardChangesDialog';
import { FotoUploader } from './FotoUploader';
import { FormActions, Modal } from './Modal';
import { PhotoConsentPanel } from './PhotoConsentPanel';
import { btnGhost } from './ui';

interface Props {
  repairId: number;
  momento: MomentoFoto;
  title: string;
  /** Una línea sobre para qué sirve. */
  description?: string;
  initialFiles?: File[];
  closeLabel: string;
  onClose: () => void;
}

/** Elegir, revisar y mandar a guardar fotos de un momento. Las elegidas no se descartan sin preguntar. */
export const AddPhotosDialog = ({ repairId, momento, title, description, initialFiles, closeLabel, onClose }: Props) => {
  const [files, setFiles] = useState<File[]>([]);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const requestClose = () => {
    if (files.length > 0) setConfirmingDiscard(true);
    else onClose();
  };

  return (
    <>
      <Modal
        isOpen
        onClose={requestClose}
        title={title}
        suspended={confirmingDiscard}
        footer={(
          <FormActions>
            <button type="button" className={btnGhost} onClick={requestClose}>{closeLabel}</button>
          </FormActions>
        )}
      >
        <div className="min-w-0 space-y-4">
          {description && <p className="text-sm text-text-2">{description}</p>}
          <FotoUploader id={`fotos-${momento}-${repairId}`} value={files} onChange={setFiles}
            initialFiles={initialFiles} />
          {files.length > 0 && (
            <PhotoConsentPanel repairId={repairId} photos={files.map((file) => ({ file, momento }))} intro={null} onDone={onClose} />
          )}
        </div>
      </Modal>
      <DiscardChangesDialog
        isOpen={confirmingDiscard}
        copy={{ title: '¿Descartar las fotos?', message: 'Las fotos que elegiste todavía no se guardaron.', discardLabel: 'Descartar fotos' }}
        onContinueEditing={() => setConfirmingDiscard(false)}
        onDiscardChanges={onClose}
      />
    </>
  );
};
