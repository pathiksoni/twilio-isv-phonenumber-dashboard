import { useState, useEffect } from 'react';
import { Modal, ModalHeader, ModalHeading, ModalBody, ModalFooter, ModalFooterActions } from '@twilio-paste/core/modal';
import { Tabs, TabList, Tab, TabPanels, TabPanel } from '@twilio-paste/core/tabs';
import { Button } from '@twilio-paste/core/button';
import { Input } from '@twilio-paste/core/input';
import { Label } from '@twilio-paste/core/label';
import { Select, Option } from '@twilio-paste/core/select';
import { Box } from '@twilio-paste/core/box';
import { Text } from '@twilio-paste/core/text';
import { Stack } from '@twilio-paste/core/stack';
import { Badge } from '@twilio-paste/core/badge';
import { HelpText } from '@twilio-paste/core/help-text';
import { useToaster, Toaster } from '@twilio-paste/core/toast';
import { putJSON } from '../utils/api';
import { isValidUrl } from '../../shared/utils/validation';
import type { PhoneNumber, ApiResponse } from '../../shared/types';

interface PhoneNumberModalProps {
  number: PhoneNumber | null;
  onClose: () => void;
  onUpdate?: () => void;
}

export function PhoneNumberModal({ number, onClose, onUpdate }: PhoneNumberModalProps) {
  const [selectedTab, setSelectedTab] = useState('basic-tab');
  const [friendlyName, setFriendlyName] = useState('');
  const [voiceUrl, setVoiceUrl] = useState('');
  const [voiceMethod, setVoiceMethod] = useState<'GET' | 'POST'>('POST');
  const [voiceFallbackUrl, setVoiceFallbackUrl] = useState('');
  const [voiceFallbackMethod, setVoiceFallbackMethod] = useState<'GET' | 'POST'>('POST');
  const [smsUrl, setSmsUrl] = useState('');
  const [smsMethod, setSmsMethod] = useState<'GET' | 'POST'>('POST');
  const [smsFallbackUrl, setSmsFallbackUrl] = useState('');
  const [smsFallbackMethod, setSmsFallbackMethod] = useState<'GET' | 'POST'>('POST');
  const [statusCallback, setStatusCallback] = useState('');
  const [statusCallbackMethod, setStatusCallbackMethod] = useState<'GET' | 'POST'>('POST');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toaster = useToaster();

  useEffect(() => {
    if (number) {
      setFriendlyName(number.friendlyName || '');
      setVoiceUrl(number.voiceUrl || '');
      setVoiceMethod(number.voiceMethod || 'POST');
      setVoiceFallbackUrl(number.voiceFallbackUrl || '');
      setVoiceFallbackMethod(number.voiceFallbackMethod || 'POST');
      setSmsUrl(number.smsUrl || '');
      setSmsMethod(number.smsMethod || 'POST');
      setSmsFallbackUrl(number.smsFallbackUrl || '');
      setSmsFallbackMethod(number.smsFallbackMethod || 'POST');
      setStatusCallback(number.statusCallback || '');
      setStatusCallbackMethod(number.statusCallbackMethod || 'POST');
      setErrors({});
      setSelectedTab('basic-tab');
    }
  }, [number]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (friendlyName && friendlyName.length > 64) {
      newErrors.friendlyName = 'Must be 64 characters or less';
    }

    if (voiceUrl && !isValidUrl(voiceUrl)) {
      newErrors.voiceUrl = 'Must be a valid HTTP or HTTPS URL';
    }

    if (voiceFallbackUrl && !isValidUrl(voiceFallbackUrl)) {
      newErrors.voiceFallbackUrl = 'Must be a valid HTTP or HTTPS URL';
    }

    if (smsUrl && !isValidUrl(smsUrl)) {
      newErrors.smsUrl = 'Must be a valid HTTP or HTTPS URL';
    }

    if (smsFallbackUrl && !isValidUrl(smsFallbackUrl)) {
      newErrors.smsFallbackUrl = 'Must be a valid HTTP or HTTPS URL';
    }

    if (statusCallback && !isValidUrl(statusCallback)) {
      newErrors.statusCallback = 'Must be a valid HTTP or HTTPS URL';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!number) return;

    if (!validateForm()) {
      toaster.push({
        message: 'Please fix validation errors before saving',
        variant: 'error',
        dismissAfter: 4000,
      });
      return;
    }

    try {
      setLoading(true);

      const updates: any = {};

      if (friendlyName !== number.friendlyName) updates.friendlyName = friendlyName || null;
      if (voiceUrl !== number.voiceUrl) updates.voiceUrl = voiceUrl || null;
      if (voiceMethod !== number.voiceMethod) updates.voiceMethod = voiceMethod;
      if (voiceFallbackUrl !== number.voiceFallbackUrl) updates.voiceFallbackUrl = voiceFallbackUrl || null;
      if (voiceFallbackMethod !== number.voiceFallbackMethod) updates.voiceFallbackMethod = voiceFallbackMethod;
      if (smsUrl !== number.smsUrl) updates.smsUrl = smsUrl || null;
      if (smsMethod !== number.smsMethod) updates.smsMethod = smsMethod;
      if (smsFallbackUrl !== number.smsFallbackUrl) updates.smsFallbackUrl = smsFallbackUrl || null;
      if (smsFallbackMethod !== number.smsFallbackMethod) updates.smsFallbackMethod = smsFallbackMethod;
      if (statusCallback !== number.statusCallback) updates.statusCallback = statusCallback || null;
      if (statusCallbackMethod !== number.statusCallbackMethod) updates.statusCallbackMethod = statusCallbackMethod;

      await putJSON<ApiResponse<PhoneNumber>>(`/api/numbers/${number.sid}`, updates);

      toaster.push({
        message: 'Phone number updated successfully',
        variant: 'success',
        dismissAfter: 4000,
      });

      if (onUpdate) {
        onUpdate();
      }

      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update phone number';
      toaster.push({
        message,
        variant: 'error',
        dismissAfter: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!number) return null;

  return (
    <>
      <Toaster {...toaster} />
      <Modal ariaLabelledby="phone-number-modal" isOpen={!!number} onDismiss={onClose} size="wide">
        <ModalHeader>
          <ModalHeading as="h3" id="phone-number-modal">
            Phone Number Configuration
          </ModalHeading>
        </ModalHeader>
        <ModalBody>
          <Tabs selectedId={selectedTab} onSelectedIdChange={setSelectedTab} baseId="config-tabs">
            <TabList aria-label="Phone configuration tabs">
              <Tab id="basic-tab">Basic</Tab>
              <Tab id="voice-tab">Voice</Tab>
              <Tab id="sms-tab">SMS</Tab>
            </TabList>
            <TabPanels>
              {/* Basic Tab */}
              <TabPanel id="basic-panel">
                <Stack orientation="vertical" spacing="space60">
                  {/* Phone Number (Read-only) */}
                  <Box>
                    <Label htmlFor="phone-number" disabled>Phone Number</Label>
                    <Input
                      id="phone-number"
                      type="text"
                      value={number.phoneNumber}
                      disabled
                      readOnly
                    />
                  </Box>

                  {/* SID (Read-only) */}
                  <Box>
                    <Label htmlFor="sid" disabled>SID</Label>
                    <Input
                      id="sid"
                      type="text"
                      value={number.sid}
                      disabled
                      readOnly
                    />
                  </Box>

                  {/* Status (Read-only) */}
                  <Box>
                    <Label htmlFor="status" disabled>Status</Label>
                    <Box marginTop="space30">
                      <Badge as="span" variant={number.status === 'active' ? 'success' : 'neutral'}>
                        {number.status}
                      </Badge>
                    </Box>
                  </Box>

                  {/* Capabilities (Read-only) */}
                  <Box>
                    <Label htmlFor="capabilities" disabled>Capabilities</Label>
                    <Box marginTop="space30">
                      <Stack orientation="horizontal" spacing="space30">
                        {number.capabilities.voice && <Badge as="span" variant="neutral">Voice</Badge>}
                        {number.capabilities.sms && <Badge as="span" variant="neutral">SMS</Badge>}
                        {number.capabilities.mms && <Badge as="span" variant="neutral">MMS</Badge>}
                        {number.capabilities.fax && <Badge as="span" variant="neutral">Fax</Badge>}
                        {!number.capabilities.voice && !number.capabilities.sms && !number.capabilities.mms && !number.capabilities.fax && (
                          <Text as="span" color="colorTextWeak">None</Text>
                        )}
                      </Stack>
                    </Box>
                  </Box>

                  {/* Friendly Name (Editable) */}
                  <Box>
                    <Label htmlFor="friendly-name">Friendly Name</Label>
                    <Input
                      id="friendly-name"
                      type="text"
                      value={friendlyName}
                      onChange={(e) => setFriendlyName(e.target.value)}
                      placeholder="Enter a friendly name (max 64 characters)"
                      hasError={!!errors.friendlyName}
                      disabled={loading}
                    />
                    {errors.friendlyName ? (
                      <HelpText variant="error">{errors.friendlyName}</HelpText>
                    ) : (
                      <HelpText>{friendlyName.length}/64 characters</HelpText>
                    )}
                  </Box>
                </Stack>
              </TabPanel>

              {/* Voice Tab */}
              <TabPanel id="voice-panel">
                <Stack orientation="vertical" spacing="space60">
                  {/* Voice URL */}
                  <Box>
                    <Label htmlFor="voice-url">Voice URL</Label>
                    <Input
                      id="voice-url"
                      type="url"
                      value={voiceUrl}
                      onChange={(e) => setVoiceUrl(e.target.value)}
                      placeholder="https://example.com/voice"
                      hasError={!!errors.voiceUrl}
                      disabled={loading}
                    />
                    {errors.voiceUrl ? (
                      <HelpText variant="error">{errors.voiceUrl}</HelpText>
                    ) : (
                      <HelpText>The URL Twilio will request when receiving an incoming call</HelpText>
                    )}
                  </Box>

                  {/* Voice Method */}
                  <Box>
                    <Label htmlFor="voice-method">Voice Method</Label>
                    <Select
                      id="voice-method"
                      value={voiceMethod}
                      onChange={(e) => setVoiceMethod(e.target.value as 'GET' | 'POST')}
                      disabled={loading}
                    >
                      <Option value="POST">POST</Option>
                      <Option value="GET">GET</Option>
                    </Select>
                    <HelpText>HTTP method for voice URL</HelpText>
                  </Box>

                  {/* Voice Fallback URL */}
                  <Box>
                    <Label htmlFor="voice-fallback-url">Voice Fallback URL</Label>
                    <Input
                      id="voice-fallback-url"
                      type="url"
                      value={voiceFallbackUrl}
                      onChange={(e) => setVoiceFallbackUrl(e.target.value)}
                      placeholder="https://example.com/voice-fallback"
                      hasError={!!errors.voiceFallbackUrl}
                      disabled={loading}
                    />
                    {errors.voiceFallbackUrl ? (
                      <HelpText variant="error">{errors.voiceFallbackUrl}</HelpText>
                    ) : (
                      <HelpText>Backup URL if voice URL fails</HelpText>
                    )}
                  </Box>

                  {/* Voice Fallback Method */}
                  <Box>
                    <Label htmlFor="voice-fallback-method">Voice Fallback Method</Label>
                    <Select
                      id="voice-fallback-method"
                      value={voiceFallbackMethod}
                      onChange={(e) => setVoiceFallbackMethod(e.target.value as 'GET' | 'POST')}
                      disabled={loading}
                    >
                      <Option value="POST">POST</Option>
                      <Option value="GET">GET</Option>
                    </Select>
                    <HelpText>HTTP method for voice fallback URL</HelpText>
                  </Box>

                  {/* Status Callback */}
                  <Box>
                    <Label htmlFor="status-callback">Status Callback URL</Label>
                    <Input
                      id="status-callback"
                      type="url"
                      value={statusCallback}
                      onChange={(e) => setStatusCallback(e.target.value)}
                      placeholder="https://example.com/status"
                      hasError={!!errors.statusCallback}
                      disabled={loading}
                    />
                    {errors.statusCallback ? (
                      <HelpText variant="error">{errors.statusCallback}</HelpText>
                    ) : (
                      <HelpText>URL for call status updates</HelpText>
                    )}
                  </Box>

                  {/* Status Callback Method */}
                  <Box>
                    <Label htmlFor="status-callback-method">Status Callback Method</Label>
                    <Select
                      id="status-callback-method"
                      value={statusCallbackMethod}
                      onChange={(e) => setStatusCallbackMethod(e.target.value as 'GET' | 'POST')}
                      disabled={loading}
                    >
                      <Option value="POST">POST</Option>
                      <Option value="GET">GET</Option>
                    </Select>
                    <HelpText>HTTP method for status callback URL</HelpText>
                  </Box>
                </Stack>
              </TabPanel>

              {/* SMS Tab */}
              <TabPanel id="sms-panel">
                <Stack orientation="vertical" spacing="space60">
                  {/* SMS URL */}
                  <Box>
                    <Label htmlFor="sms-url">SMS URL</Label>
                    <Input
                      id="sms-url"
                      type="url"
                      value={smsUrl}
                      onChange={(e) => setSmsUrl(e.target.value)}
                      placeholder="https://example.com/sms"
                      hasError={!!errors.smsUrl}
                      disabled={loading}
                    />
                    {errors.smsUrl ? (
                      <HelpText variant="error">{errors.smsUrl}</HelpText>
                    ) : (
                      <HelpText>The URL Twilio will request when receiving an incoming SMS</HelpText>
                    )}
                  </Box>

                  {/* SMS Method */}
                  <Box>
                    <Label htmlFor="sms-method">SMS Method</Label>
                    <Select
                      id="sms-method"
                      value={smsMethod}
                      onChange={(e) => setSmsMethod(e.target.value as 'GET' | 'POST')}
                      disabled={loading}
                    >
                      <Option value="POST">POST</Option>
                      <Option value="GET">GET</Option>
                    </Select>
                    <HelpText>HTTP method for SMS URL</HelpText>
                  </Box>

                  {/* SMS Fallback URL */}
                  <Box>
                    <Label htmlFor="sms-fallback-url">SMS Fallback URL</Label>
                    <Input
                      id="sms-fallback-url"
                      type="url"
                      value={smsFallbackUrl}
                      onChange={(e) => setSmsFallbackUrl(e.target.value)}
                      placeholder="https://example.com/sms-fallback"
                      hasError={!!errors.smsFallbackUrl}
                      disabled={loading}
                    />
                    {errors.smsFallbackUrl ? (
                      <HelpText variant="error">{errors.smsFallbackUrl}</HelpText>
                    ) : (
                      <HelpText>Backup URL if SMS URL fails</HelpText>
                    )}
                  </Box>

                  {/* SMS Fallback Method */}
                  <Box>
                    <Label htmlFor="sms-fallback-method">SMS Fallback Method</Label>
                    <Select
                      id="sms-fallback-method"
                      value={smsFallbackMethod}
                      onChange={(e) => setSmsFallbackMethod(e.target.value as 'GET' | 'POST')}
                      disabled={loading}
                    >
                      <Option value="POST">POST</Option>
                      <Option value="GET">GET</Option>
                    </Select>
                    <HelpText>HTTP method for SMS fallback URL</HelpText>
                  </Box>
                </Stack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>
        <ModalFooter>
          <ModalFooterActions>
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave} loading={loading} disabled={loading}>
              Save Changes
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </Modal>
    </>
  );
}
