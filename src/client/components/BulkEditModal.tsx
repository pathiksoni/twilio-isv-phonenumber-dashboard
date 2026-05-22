import { useState } from 'react';
import { Modal, ModalHeader, ModalHeading, ModalBody, ModalFooter, ModalFooterActions } from '@twilio-paste/core/modal';
import { Button } from '@twilio-paste/core/button';
import { Input } from '@twilio-paste/core/input';
import { Label } from '@twilio-paste/core/label';
import { Select, Option } from '@twilio-paste/core/select';
import { Checkbox } from '@twilio-paste/core/checkbox';
import { Box } from '@twilio-paste/core/box';
import { Stack } from '@twilio-paste/core/stack';
import { HelpText } from '@twilio-paste/core/help-text';
import { useToaster, Toaster } from '@twilio-paste/core/toast';
import { postJSON } from '../utils/api';
import type { PhoneNumberUpdateRequest, ApiResponse } from '../../shared/types';

interface BulkEditModalProps {
  isOpen: boolean;
  selectedIds: string[];
  onClose: () => void;
  onUpdate?: () => void;
}

export function BulkEditModal({ isOpen, selectedIds, onClose, onUpdate }: BulkEditModalProps) {
  const [voiceUrl, setVoiceUrl] = useState('');
  const [voiceMethod, setVoiceMethod] = useState<'GET' | 'POST'>('POST');
  const [smsUrl, setSmsUrl] = useState('');
  const [smsMethod, setSmsMethod] = useState<'GET' | 'POST'>('POST');
  const [updateOnlyEmpty, setUpdateOnlyEmpty] = useState(false);
  const [loading, setLoading] = useState(false);
  const toaster = useToaster();

  const handleSave = async () => {
    try {
      setLoading(true);

      const updates: PhoneNumberUpdateRequest = {};
      if (voiceUrl) {
        updates.voiceUrl = voiceUrl;
        updates.voiceMethod = voiceMethod;
      }
      if (smsUrl) {
        updates.smsUrl = smsUrl;
        updates.smsMethod = smsMethod;
      }

      const response = await postJSON<ApiResponse<any>>('/api/numbers/bulk/update', {
        sids: selectedIds,
        updates,
        updateOnlyEmpty,
      });

      const { succeeded, failed } = response.data;

      if (failed.length === 0) {
        toaster.push({
          message: `Successfully updated ${succeeded.length} phone numbers`,
          variant: 'success',
          dismissAfter: 4000,
        });
      } else {
        toaster.push({
          message: `Updated ${succeeded.length} of ${selectedIds.length}. ${failed.length} failed.`,
          variant: 'warning',
          dismissAfter: 6000,
        });
      }

      if (onUpdate) onUpdate();

      // Reset form
      setVoiceUrl('');
      setSmsUrl('');
      setUpdateOnlyEmpty(false);

      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bulk update failed';
      toaster.push({
        message,
        variant: 'error',
        dismissAfter: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Toaster {...toaster} />
      <Modal ariaLabelledby="bulk-edit-modal" isOpen={isOpen} onDismiss={onClose} size="default">
        <ModalHeader>
          <ModalHeading as="h3" id="bulk-edit-modal">
            Edit {selectedIds.length} Phone Numbers
          </ModalHeading>
        </ModalHeader>
        <ModalBody>
          <Stack orientation="vertical" spacing="space60">
            <Box>
              <Checkbox
                id="update-only-empty"
                checked={updateOnlyEmpty}
                onChange={() => setUpdateOnlyEmpty(!updateOnlyEmpty)}
              >
                Only update empty fields
              </Checkbox>
              <HelpText>
                When enabled, values will only be set if the field is currently empty
              </HelpText>
            </Box>

            {/* Voice URL */}
            <Box>
              <Label htmlFor="bulk-voice-url">Voice URL</Label>
              <Input
                id="bulk-voice-url"
                type="url"
                value={voiceUrl}
                onChange={(e) => setVoiceUrl(e.target.value)}
                placeholder="https://example.com/voice"
                disabled={loading}
              />
              <HelpText>URL for incoming voice calls</HelpText>
            </Box>

            {/* Voice Method */}
            <Box>
              <Label htmlFor="bulk-voice-method">Voice Method</Label>
              <Select
                id="bulk-voice-method"
                value={voiceMethod}
                onChange={(e) => setVoiceMethod(e.target.value as 'GET' | 'POST')}
                disabled={loading}
              >
                <Option value="POST">POST</Option>
                <Option value="GET">GET</Option>
              </Select>
            </Box>

            {/* SMS URL */}
            <Box>
              <Label htmlFor="bulk-sms-url">SMS URL</Label>
              <Input
                id="bulk-sms-url"
                type="url"
                value={smsUrl}
                onChange={(e) => setSmsUrl(e.target.value)}
                placeholder="https://example.com/sms"
                disabled={loading}
              />
              <HelpText>URL for incoming SMS messages</HelpText>
            </Box>

            {/* SMS Method */}
            <Box>
              <Label htmlFor="bulk-sms-method">SMS Method</Label>
              <Select
                id="bulk-sms-method"
                value={smsMethod}
                onChange={(e) => setSmsMethod(e.target.value as 'GET' | 'POST')}
                disabled={loading}
              >
                <Option value="POST">POST</Option>
                <Option value="GET">GET</Option>
              </Select>
            </Box>
          </Stack>
        </ModalBody>
        <ModalFooter>
          <ModalFooterActions>
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave} loading={loading} disabled={loading}>
              Update {selectedIds.length} Numbers
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </Modal>
    </>
  );
}
