import React from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface CustomDurationModalProps {
  visible: boolean;
  onClose: () => void;
  customInputText: string;
  onChangeCustomInputText: (text: string) => void;
  onApplyCustomMinutes: () => void;
}

export const CustomDurationModal: React.FC<CustomDurationModalProps> = ({
  visible,
  onClose,
  customInputText,
  onChangeCustomInputText,
  onApplyCustomMinutes,
}) => {
  const theme = useAppTheme();
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlayBg }]}>
          <TouchableWithoutFeedback>
            <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Atur Durasi Kustom</Text>
                <TouchableOpacity
                  onPress={onClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={20} color={theme.textSub} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.modalSubtitle, { color: theme.textSub }]}>
                Tentukan berapa menit kamu ingin fokus (1 – 180 menit):
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.borderStrong,
                    color: theme.text,
                  },
                ]}
                placeholder="Contoh: 35"
                placeholderTextColor={theme.textMuted}
                keyboardType="number-pad"
                maxLength={3}
                returnKeyType="done"
                onSubmitEditing={onApplyCustomMinutes}
                value={customInputText}
                onChangeText={onChangeCustomInputText}
                autoFocus
              />
              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: theme.ctaBg }]}
                onPress={onApplyCustomMinutes}
                activeOpacity={0.85}
              >
                <Text style={[styles.modalSubmitText, { color: theme.ctaText }]}>
                  Pasang Durasi
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 27, 51, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F1B33',
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 16,
    lineHeight: 18,
  },
  modalInput: {
    height: 48,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F1B33',
    marginBottom: 18,
    backgroundColor: '#F8FAFC',
  },
  modalSubmitBtn: {
    height: 46,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
