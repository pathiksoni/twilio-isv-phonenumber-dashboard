import { useState, useEffect } from 'react';
import { Box } from '@twilio-paste/core/box';
import { Heading } from '@twilio-paste/core/heading';
import { Card } from '@twilio-paste/core/card';
import { Text } from '@twilio-paste/core/text';
import { Stack } from '@twilio-paste/core/stack';
import { Separator } from '@twilio-paste/core/separator';
import { Badge } from '@twilio-paste/core/badge';
import { Button } from '@twilio-paste/core/button';
import { Input } from '@twilio-paste/core/input';
import { Label } from '@twilio-paste/core/label';
import { Select, Option } from '@twilio-paste/core/select';
import { Switch } from '@twilio-paste/core/switch';
import { Spinner } from '@twilio-paste/core/spinner';
import { useToaster, Toaster } from '@twilio-paste/core/toast';
import { Modal, ModalHeader, ModalHeading, ModalBody, ModalFooter, ModalFooterActions } from '@twilio-paste/core/modal';
import { HelpText } from '@twilio-paste/core/help-text';
import { Checkbox, CheckboxGroup } from '@twilio-paste/core/checkbox';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithAuth } from '../utils/api';

interface CronSchedule {
  id: string;
  name: string;
  schedule: string;
  mode: 'shallow' | 'deep' | 'delta';
  enabled: boolean;
}

export function Settings() {
  const { account } = useAuth();
  const toaster = useToaster();
  const [storageMode, setStorageMode] = useState<'session' | 'encrypted' | null>(null);
  const [schedules, setSchedules] = useState<CronSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<CronSchedule | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    schedule: '',
    mode: 'delta' as 'shallow' | 'deep' | 'delta',
  });
  const [scheduleConfig, setScheduleConfig] = useState({
    frequency: 'daily' as 'daily' | 'weekly' | 'hourly' | 'custom',
    time: '02:00',
    dayOfWeek: '0', // 0 = Sunday
    hourStart: '9',
    hourEnd: '17',
    daysOfWeek: ['1', '2', '3', '4', '5'] as string[], // Mon-Fri
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);

      // Get storage mode
      const verifyResponse = await fetchWithAuth('/api/auth/verify');
      if (verifyResponse.ok) {
        const result = await verifyResponse.json();
        const mode = result.data.storageMode;
        setStorageMode(mode);

        // Get cron schedules if encrypted storage
        if (mode === 'encrypted') {
          const schedulesResponse = await fetchWithAuth('/api/cron/schedules');
          if (schedulesResponse.ok) {
            const schedulesResult = await schedulesResponse.json();
            setSchedules(schedulesResult.data);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSchedule = async (schedule: CronSchedule) => {
    try {
      const endpoint = schedule.enabled
        ? `/api/cron/schedules/${schedule.id}/disable`
        : `/api/cron/schedules/${schedule.id}/enable`;

      const response = await fetchWithAuth(endpoint, { method: 'POST' });

      if (!response.ok) throw new Error('Failed to toggle schedule');

      toaster.push({
        message: `Schedule ${schedule.enabled ? 'disabled' : 'enabled'} successfully`,
        variant: 'success',
        dismissAfter: 3000,
      });

      fetchSettings();
    } catch (error) {
      toaster.push({
        message: error instanceof Error ? error.message : 'Failed to toggle schedule',
        variant: 'error',
        dismissAfter: 4000,
      });
    }
  };

  // Parse cron expression to config
  const parseCronToConfig = (cronExpr: string) => {
    const parts = cronExpr.split(' ');
    if (parts.length !== 5) return;

    const [minute, hour, , , dayOfWeek] = parts;

    // Daily: 0 2 * * * (every day at 2 AM)
    if (hour !== '*' && dayOfWeek === '*' && !hour.includes('-')) {
      setScheduleConfig({
        ...scheduleConfig,
        frequency: 'daily',
        time: `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`,
      });
    }
    // Weekly: 0 3 * * 0 (every Sunday at 3 AM)
    else if (hour !== '*' && dayOfWeek !== '*' && !dayOfWeek.includes(',') && !hour.includes('-')) {
      setScheduleConfig({
        ...scheduleConfig,
        frequency: 'weekly',
        time: `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`,
        dayOfWeek,
      });
    }
    // Hourly: 0 9-17 * * 1-5 (every hour 9-5, Mon-Fri)
    else if (hour.includes('-') && dayOfWeek.includes('-')) {
      const [start, end] = hour.split('-');
      setScheduleConfig({
        ...scheduleConfig,
        frequency: 'hourly',
        hourStart: start,
        hourEnd: end,
        daysOfWeek: ['1', '2', '3', '4', '5'],
      });
    } else {
      setScheduleConfig({ ...scheduleConfig, frequency: 'custom' });
    }
  };

  // Generate cron expression from config
  const generateCronExpression = (): string => {
    const { frequency, time, dayOfWeek, hourStart, hourEnd, daysOfWeek } = scheduleConfig;

    switch (frequency) {
      case 'daily': {
        const [hour, minute] = time.split(':');
        return `${minute} ${hour} * * *`;
      }
      case 'weekly': {
        const [hour, minute] = time.split(':');
        return `${minute} ${hour} * * ${dayOfWeek}`;
      }
      case 'hourly': {
        const days = daysOfWeek.join(',');
        return `0 ${hourStart}-${hourEnd} * * ${days}`;
      }
      case 'custom':
        return editForm.schedule;
      default:
        return editForm.schedule;
    }
  };

  const handleCreateSchedule = () => {
    setIsCreating(true);
    setEditingSchedule(null);
    setEditForm({
      name: '',
      schedule: '0 2 * * *',
      mode: 'delta',
    });
    setScheduleConfig({
      frequency: 'daily',
      time: '02:00',
      dayOfWeek: '0',
      hourStart: '9',
      hourEnd: '17',
      daysOfWeek: ['1', '2', '3', '4', '5'],
    });
    setIsEditModalOpen(true);
  };

  const handleEditSchedule = (schedule: CronSchedule) => {
    setIsCreating(false);
    setEditingSchedule(schedule);
    setEditForm({
      name: schedule.name,
      schedule: schedule.schedule,
      mode: schedule.mode,
    });
    parseCronToConfig(schedule.schedule);
    setIsEditModalOpen(true);
  };

  const handleSaveSchedule = async () => {
    try {
      // Generate cron expression from config if not custom
      const cronExpression = scheduleConfig.frequency === 'custom'
        ? editForm.schedule
        : generateCronExpression();

      // Validate
      if (!editForm.name.trim()) {
        toaster.push({
          message: 'Please enter a schedule name',
          variant: 'error',
          dismissAfter: 3000,
        });
        return;
      }

      let response;
      if (isCreating) {
        // Create new schedule
        const scheduleId = editForm.name.toLowerCase().replace(/\s+/g, '-');
        response = await fetchWithAuth('/api/cron/schedules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: scheduleId,
            name: editForm.name,
            schedule: cronExpression,
            mode: editForm.mode,
            enabled: true,
          }),
        });
      } else {
        // Update existing schedule
        if (!editingSchedule) return;
        response = await fetchWithAuth(`/api/cron/schedules/${editingSchedule.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...editForm,
            schedule: cronExpression,
          }),
        });
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || `Failed to ${isCreating ? 'create' : 'update'} schedule`);
      }

      toaster.push({
        message: `Schedule ${isCreating ? 'created' : 'updated'} successfully`,
        variant: 'success',
        dismissAfter: 3000,
      });

      setIsEditModalOpen(false);
      fetchSettings();
    } catch (error) {
      toaster.push({
        message: error instanceof Error ? error.message : 'Failed to update schedule',
        variant: 'error',
        dismissAfter: 4000,
      });
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;

    try {
      const response = await fetchWithAuth(`/api/cron/schedules/${scheduleId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete schedule');

      toaster.push({
        message: 'Schedule deleted successfully',
        variant: 'success',
        dismissAfter: 3000,
      });

      fetchSettings();
    } catch (error) {
      toaster.push({
        message: error instanceof Error ? error.message : 'Failed to delete schedule',
        variant: 'error',
        dismissAfter: 4000,
      });
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <Spinner size="sizeIcon110" decorative={false} title="Loading settings" />
      </Box>
    );
  }

  return (
    <Box>
      <Toaster {...toaster} />
      <Heading as="h1" variant="heading10" marginBottom="space70">
        Settings
      </Heading>

      <Stack orientation="vertical" spacing="space70">
        {/* Account Information */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            Account Information
          </Heading>
          <Stack orientation="vertical" spacing="space40">
            <Box>
              <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" color="colorTextWeak">
                Account Name
              </Text>
              <Text as="p" fontSize="fontSize40" fontWeight="fontWeightBold">
                {account?.friendlyName}
              </Text>
            </Box>

            <Separator orientation="horizontal" />

            <Box>
              <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" color="colorTextWeak">
                Account SID
              </Text>
              <Text as="p" fontSize="fontSize30" fontFamily="fontFamilyCode">
                {account?.accountSid}
              </Text>
            </Box>

            <Separator orientation="horizontal" />

            <Box>
              <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" color="colorTextWeak">
                Status
              </Text>
              <Text as="p" fontSize="fontSize30">
                {account?.status}
              </Text>
            </Box>

            <Separator orientation="horizontal" />

            <Box>
              <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" color="colorTextWeak">
                Account Type
              </Text>
              <Text as="p" fontSize="fontSize30">
                {account?.type}
              </Text>
            </Box>
          </Stack>
        </Card>

        {/* Session Information */}
        <Card>
          <Heading as="h3" variant="heading30" marginBottom="space50">
            Session & Security
          </Heading>
          <Stack orientation="vertical" spacing="space40">
            <Box>
              <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" color="colorTextWeak">
                Storage Mode
              </Text>
              <Box display="flex" alignItems="center" columnGap="space30">
                <Text as="p" fontSize="fontSize30">
                  {storageMode === 'encrypted' ? 'Encrypted Storage' : 'Session Only'}
                </Text>
                <Badge
                  as="span"
                  variant={storageMode === 'encrypted' ? 'success' : 'warning'}
                >
                  {storageMode === 'encrypted' ? 'Persistent' : 'Temporary'}
                </Badge>
              </Box>
              {storageMode === 'session' && (
                <Text as="p" color="colorTextWarning" marginTop="space30">
                  Note: Session-only mode will lose credentials on server restart. Scheduled syncs will not work.
                </Text>
              )}
            </Box>

            <Separator orientation="horizontal" />

            <Text as="p">
              Your Twilio credentials are stored securely:
            </Text>
            <Box as="ul" paddingLeft="space70">
              <Text as="li">Session tokens expire after 24 hours of inactivity</Text>
              <Text as="li">Credentials encrypted with AES-256-GCM</Text>
              <Text as="li">Session tokens are validated on every request</Text>
              <Text as="li">Use the "Sign Out" button to invalidate your session</Text>
            </Box>
          </Stack>
        </Card>

        {/* Scheduled Syncs */}
        {storageMode === 'encrypted' ? (
          <Card>
            <Box display="flex" justifyContent="space-between" alignItems="center" marginBottom="space50">
              <Heading as="h3" variant="heading30">
                Scheduled Syncs
              </Heading>
              <Box display="flex" alignItems="center" columnGap="space30">
                <Badge as="span" variant="success">
                  {schedules.filter((s) => s.enabled).length} Active
                </Badge>
                <Button variant="primary" size="small" onClick={handleCreateSchedule}>
                  Create New Schedule
                </Button>
              </Box>
            </Box>

            {schedules.length === 0 ? (
              <Box padding="space60" textAlign="center">
                <Text as="p" color="colorTextWeak">
                  No scheduled syncs configured. Add schedules via environment variables or API.
                </Text>
              </Box>
            ) : (
              <Stack orientation="vertical" spacing="space50">
                {schedules.map((schedule) => (
                  <Card key={schedule.id} padding="space60">
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                      <Box flex="1">
                        <Box display="flex" alignItems="center" columnGap="space30" marginBottom="space30">
                          <Text as="p" fontSize="fontSize40" fontWeight="fontWeightBold">
                            {schedule.name}
                          </Text>
                          <Badge
                            as="span"
                            variant={schedule.mode === 'deep' ? 'new' : schedule.mode === 'delta' ? 'success' : 'neutral'}
                          >
                            {schedule.mode}
                          </Badge>
                        </Box>

                        <Stack orientation="vertical" spacing="space20">
                          <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                            Schedule: <Text as="span" fontFamily="fontFamilyCode">{schedule.schedule}</Text>
                          </Text>
                          <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                            Status: {schedule.enabled ? '✓ Enabled' : '✗ Disabled'}
                          </Text>
                        </Stack>
                      </Box>

                      <Box display="flex" alignItems="center" columnGap="space30">
                        <Switch
                          checked={schedule.enabled}
                          onChange={() => handleToggleSchedule(schedule)}
                        >
                          {schedule.enabled ? 'Enabled' : 'Disabled'}
                        </Switch>
                        <Button
                          variant="secondary"
                          size="small"
                          onClick={() => handleEditSchedule(schedule)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="small"
                          onClick={() => handleDeleteSchedule(schedule.id)}
                        >
                          Delete
                        </Button>
                      </Box>
                    </Box>
                  </Card>
                ))}
              </Stack>
            )}

            <Box marginTop="space60" paddingTop="space60" borderTopWidth="borderWidth10" borderTopStyle="solid" borderTopColor="colorBorderWeak">
              <Text as="p" fontSize="fontSize20" color="colorTextWeak">
                <strong>Cron Expression Format:</strong> minute hour day-of-month month day-of-week
              </Text>
              <Box as="ul" paddingLeft="space70" marginTop="space30">
                <Text as="li" fontSize="fontSize20" color="colorTextWeak">
                  <Text as="span" fontFamily="fontFamilyCode">0 2 * * *</Text> - Every day at 2:00 AM
                </Text>
                <Text as="li" fontSize="fontSize20" color="colorTextWeak">
                  <Text as="span" fontFamily="fontFamilyCode">0 3 * * 0</Text> - Every Sunday at 3:00 AM
                </Text>
                <Text as="li" fontSize="fontSize20" color="colorTextWeak">
                  <Text as="span" fontFamily="fontFamilyCode">0 9-17 * * 1-5</Text> - Every hour 9 AM-5 PM, Mon-Fri
                </Text>
              </Box>
            </Box>
          </Card>
        ) : storageMode === 'session' ? (
          <Card>
            <Heading as="h3" variant="heading30" marginBottom="space50">
              Scheduled Syncs
            </Heading>
            <Box padding="space60" textAlign="center">
              <Text as="p" color="colorTextWarning">
                Scheduled syncs are not available with session-only storage mode.
                Please log in with "Encrypted Storage" to enable scheduled syncs.
              </Text>
            </Box>
          </Card>
        ) : null}
      </Stack>

      {/* Edit Schedule Modal */}
      <Modal
        ariaLabelledby="edit-schedule-modal"
        isOpen={isEditModalOpen}
        onDismiss={() => setIsEditModalOpen(false)}
        size="default"
      >
        <ModalHeader>
          <ModalHeading as="h3" id="edit-schedule-modal">
            {isCreating ? 'Create New Schedule' : 'Edit Schedule'}
          </ModalHeading>
        </ModalHeader>
        <ModalBody>
          <Stack orientation="vertical" spacing="space60">
            <Box>
              <Label htmlFor="schedule-name">Schedule Name</Label>
              <Input
                id="schedule-name"
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </Box>

            <Box>
              <Label htmlFor="schedule-mode">Sync Mode</Label>
              <Select
                id="schedule-mode"
                value={editForm.mode}
                onChange={(e) => setEditForm({ ...editForm, mode: e.target.value as any })}
              >
                <Option value="shallow">Shallow (Subaccounts only)</Option>
                <Option value="delta">Delta (Changes since last sync)</Option>
                <Option value="deep">Deep (Complete inventory)</Option>
              </Select>
            </Box>

            <Separator orientation="horizontal" />

            <Box>
              <Label htmlFor="schedule-frequency">Schedule Frequency</Label>
              <Select
                id="schedule-frequency"
                value={scheduleConfig.frequency}
                onChange={(e) => setScheduleConfig({ ...scheduleConfig, frequency: e.target.value as any })}
              >
                <Option value="daily">Daily</Option>
                <Option value="weekly">Weekly</Option>
                <Option value="hourly">Hourly (Business Hours)</Option>
                <Option value="custom">Custom (Cron Expression)</Option>
              </Select>
            </Box>

            {scheduleConfig.frequency === 'daily' && (
              <Box>
                <Label htmlFor="daily-time">Time (24-hour format)</Label>
                <Input
                  id="daily-time"
                  type="time"
                  value={scheduleConfig.time}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, time: e.target.value })}
                />
                <HelpText>Sync will run every day at this time</HelpText>
              </Box>
            )}

            {scheduleConfig.frequency === 'weekly' && (
              <>
                <Box>
                  <Label htmlFor="weekly-time">Time (24-hour format)</Label>
                  <Input
                    id="weekly-time"
                    type="time"
                    value={scheduleConfig.time}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, time: e.target.value })}
                  />
                </Box>
                <Box>
                  <Label htmlFor="weekly-day">Day of Week</Label>
                  <Select
                    id="weekly-day"
                    value={scheduleConfig.dayOfWeek}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, dayOfWeek: e.target.value })}
                  >
                    <Option value="0">Sunday</Option>
                    <Option value="1">Monday</Option>
                    <Option value="2">Tuesday</Option>
                    <Option value="3">Wednesday</Option>
                    <Option value="4">Thursday</Option>
                    <Option value="5">Friday</Option>
                    <Option value="6">Saturday</Option>
                  </Select>
                  <HelpText>Sync will run every week on this day</HelpText>
                </Box>
              </>
            )}

            {scheduleConfig.frequency === 'hourly' && (
              <>
                <Box>
                  <Label htmlFor="hourly-start">Start Hour (24-hour format)</Label>
                  <Select
                    id="hourly-start"
                    value={scheduleConfig.hourStart}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, hourStart: e.target.value })}
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <Option key={i} value={String(i)}>
                        {String(i).padStart(2, '0')}:00
                      </Option>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <Label htmlFor="hourly-end">End Hour (24-hour format)</Label>
                  <Select
                    id="hourly-end"
                    value={scheduleConfig.hourEnd}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, hourEnd: e.target.value })}
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <Option key={i} value={String(i)}>
                        {String(i).padStart(2, '0')}:00
                      </Option>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <CheckboxGroup
                    name="days-of-week"
                    legend="Days of Week"
                    helpText="Select which days to run the hourly sync"
                  >
                    <Checkbox
                      id="day-1"
                      checked={scheduleConfig.daysOfWeek.includes('1')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '1']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '1'),
                        });
                      }}
                    >
                      Monday
                    </Checkbox>
                    <Checkbox
                      id="day-2"
                      checked={scheduleConfig.daysOfWeek.includes('2')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '2']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '2'),
                        });
                      }}
                    >
                      Tuesday
                    </Checkbox>
                    <Checkbox
                      id="day-3"
                      checked={scheduleConfig.daysOfWeek.includes('3')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '3']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '3'),
                        });
                      }}
                    >
                      Wednesday
                    </Checkbox>
                    <Checkbox
                      id="day-4"
                      checked={scheduleConfig.daysOfWeek.includes('4')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '4']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '4'),
                        });
                      }}
                    >
                      Thursday
                    </Checkbox>
                    <Checkbox
                      id="day-5"
                      checked={scheduleConfig.daysOfWeek.includes('5')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '5']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '5'),
                        });
                      }}
                    >
                      Friday
                    </Checkbox>
                    <Checkbox
                      id="day-6"
                      checked={scheduleConfig.daysOfWeek.includes('6')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '6']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '6'),
                        });
                      }}
                    >
                      Saturday
                    </Checkbox>
                    <Checkbox
                      id="day-0"
                      checked={scheduleConfig.daysOfWeek.includes('0')}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setScheduleConfig({
                          ...scheduleConfig,
                          daysOfWeek: checked
                            ? [...scheduleConfig.daysOfWeek, '0']
                            : scheduleConfig.daysOfWeek.filter((d) => d !== '0'),
                        });
                      }}
                    >
                      Sunday
                    </Checkbox>
                  </CheckboxGroup>
                  <HelpText>Sync will run every hour between the specified times on selected days</HelpText>
                </Box>
              </>
            )}

            {scheduleConfig.frequency === 'custom' && (
              <Box>
                <Label htmlFor="schedule-cron">Cron Expression</Label>
                <Input
                  id="schedule-cron"
                  type="text"
                  value={editForm.schedule}
                  onChange={(e) => setEditForm({ ...editForm, schedule: e.target.value })}
                  placeholder="0 2 * * *"
                />
                <HelpText>Format: minute hour day-of-month month day-of-week</HelpText>
              </Box>
            )}

            {scheduleConfig.frequency !== 'custom' && (
              <Box paddingTop="space40" paddingBottom="space40" backgroundColor="colorBackgroundRowStriped" padding="space40" borderRadius="borderRadius20">
                <Text as="p" fontSize="fontSize20" fontWeight="fontWeightBold" marginBottom="space20">
                  Generated Cron Expression:
                </Text>
                <Text as="p" fontFamily="fontFamilyCode" fontSize="fontSize30">
                  {generateCronExpression()}
                </Text>
              </Box>
            )}
          </Stack>
        </ModalBody>
        <ModalFooter>
          <ModalFooterActions>
            <Button variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveSchedule}>
              {isCreating ? 'Create Schedule' : 'Save Changes'}
            </Button>
          </ModalFooterActions>
        </ModalFooter>
      </Modal>
    </Box>
  );
}
