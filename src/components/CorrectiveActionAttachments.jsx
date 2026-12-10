import React, { useEffect, useState } from 'react';
import { Alert, Button, Empty, List, Modal, Tooltip, Upload, message } from 'antd';
import { PaperClipOutlined, UploadOutlined } from '@ant-design/icons';
import { correctiveActionsApi } from '../utils/correctiveActionsApi';

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx';
const MAX_SIZE = 10 * 1024 * 1024;
const attachmentsOnly = (media) => (Array.isArray(media) ? media : [])
  .filter((file) => !file.collection_name || file.collection_name === 'attachments');

export default function CorrectiveActionAttachments({ record }) {
  const [open, setOpen] = useState(false);
  const [attachments, setAttachments] = useState(() => attachmentsOnly(record.media));
  const [fileList, setFileList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setAttachments(attachmentsOnly(record.media));
  }, [record.id, record.media]);

  const openModal = async (event) => {
    event.stopPropagation();
    setOpen(true);
    setError('');
    setLoading(true);
    try {
      const files = await correctiveActionsApi.listAttachments(record.id);
      setAttachments(attachmentsOnly(files));
    } catch (err) {
      setError(err?.response?.data?.message || 'Impossible de charger les pièces jointes.');
    } finally {
      setLoading(false);
    }
  };

  const upload = async () => {
    if (!fileList.length || uploading) return;
    setUploading(true);
    setError('');
    try {
      const result = await correctiveActionsApi.addAttachments(
        record.id, fileList.map((file) => file.originFileObj || file)
      );
      setAttachments(attachmentsOnly(result.data.media));
      setFileList([]);
      message.success('Pièces jointes ajoutées.');
    } catch (err) {
      const data = err?.response?.data;
      const details = Object.values(data?.errors || {}).flat().join(' ');
      setError(details || data?.message || "Échec de l'ajout des pièces jointes.");
    } finally {
      setUploading(false);
    }
  };

  if (!record.completion_date) return null;

  const label = attachments.length
    ? `Pièces jointes (${attachments.length})`
    : 'Ajouter des pièces jointes';

  return (
    <>
      <Tooltip title={label}>
        <Button
          type="text"
          size="small"
          aria-label={label}
          icon={<PaperClipOutlined />}
          style={{ color: attachments.length ? '#389e0d' : '#8c8c8c' }}
          onClick={openModal}
        />
      </Tooltip>
      <Modal
        title={`Pièces jointes — ${record.code || record.id}`}
        open={open}
        onCancel={() => { if (!uploading) { setOpen(false); setFileList([]); } }}
        closable={!uploading}
        maskClosable={!uploading}
        keyboard={!uploading}
        footer={[
          <Button key="close" disabled={uploading} onClick={() => { setOpen(false); setFileList([]); }}>
            Fermer
          </Button>,
          <Button key="upload" type="primary" loading={uploading}
            disabled={loading || !fileList.length} onClick={upload}>
            Téléverser
          </Button>,
        ]}
      >
        {error && <Alert type="error" showIcon message={error} className="mb-3" />}
        <List
          loading={loading}
          dataSource={attachments}
          rowKey="id"
          locale={{ emptyText: <Empty description="Aucune pièce jointe" /> }}
          renderItem={(file) => (
            <List.Item>
              <a href={file.original_url} target="_blank" rel="noopener noreferrer"
                style={{ overflowWrap: 'anywhere' }}>
                <PaperClipOutlined /> {file.file_name}
              </a>
              <span className="ml-2 whitespace-nowrap text-gray-500">
                {(file.size / 1024 / 1024).toFixed(2)} Mo
              </span>
            </List.Item>
          )}
        />
        <p className="mt-4 text-gray-500">
          PDF, JPG, JPEG, PNG, WebP, DOC, DOCX. 10 fichiers maximum par envoi, 10 Mo par fichier.
        </p>
        <Upload
          accept={ACCEPT}
          multiple
          disabled={uploading || loading}
          fileList={fileList}
          beforeUpload={(file, batch) => {
            if (fileList.length + batch.length > 10) {
              if (file === batch[0]) message.error('Sélectionnez au maximum 10 fichiers par envoi.');
              return Upload.LIST_IGNORE;
            }
            if (!/\.(pdf|jpe?g|png|webp|docx?)$/i.test(file.name)) {
              message.error(`${file.name} : format non pris en charge.`);
              return Upload.LIST_IGNORE;
            }
            if (file.size > MAX_SIZE) {
              message.error(`${file.name} : la taille maximale est de 10 Mo.`);
              return Upload.LIST_IGNORE;
            }
            return false;
          }}
          onChange={({ fileList: files }) => setFileList(files)}
        >
          <Button disabled={uploading || loading} icon={<UploadOutlined />}>
            Sélectionner des fichiers
          </Button>
        </Upload>
      </Modal>
    </>
  );
}
