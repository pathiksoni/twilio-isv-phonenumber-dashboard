import { Box } from '@twilio-paste/core/box';
import { Button } from '@twilio-paste/core/button';
import { Text } from '@twilio-paste/core/text';
import { Stack } from '@twilio-paste/core/stack';

interface BulkActionBarProps {
  selectedCount: number;
  onClear: () => void;
  onBulkEdit: () => void;
  onBulkExport: () => void;
}

export function BulkActionBar({ selectedCount, onClear, onBulkEdit, onBulkExport }: BulkActionBarProps) {
  return (
    <Box
      position="fixed"
      bottom="0"
      left="0"
      right="0"
      backgroundColor="colorBackgroundBodyInverse"
      padding="space50"
      display="flex"
      justifyContent="space-between"
      alignItems="center"
      boxShadow="shadow"
      zIndex="zIndex90"
    >
      <Text color="colorTextInverse" fontWeight="fontWeightBold">
        {selectedCount} phone number{selectedCount !== 1 ? 's' : ''} selected
      </Text>
      <Stack orientation="horizontal" spacing="space30">
        <Button variant="inverse_link" onClick={onClear}>
          Clear Selection
        </Button>
        <Button variant="inverse" onClick={onBulkExport}>
          Export Selected
        </Button>
        <Button variant="inverse" onClick={onBulkEdit}>
          Edit Selected
        </Button>
      </Stack>
    </Box>
  );
}
