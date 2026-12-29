import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { checkUsernameExists, claimUsername, updateUserData } from '../../../Backend/Firebase/DBAPI';
import { showToast } from '../../../Backend/Zustand/AppStore';
import { useUserStore } from '../../../Backend/Zustand/UserStore';
import { uploadImage } from '../../../Backend/imageUpload';
import { Avatar, Button, Card, Input, Txt } from '../../../Components/ui';
import Screen, { goBack } from '../../../Components/ui/Screen';

export default function EditProfile() {
  const user = useUserStore((state) => state.user);
  const [image, setImage] = useState<string | undefined>(user?.image);
  const [username, setUsername] = useState(user?.username ?? '');
  const [fullname, setFullname] = useState(user?.fullname ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  if (!user) {
    return (
      <Screen title="Edit profile" back width={520}>
        <Button title="Sign in" onPress={() => router.replace('/Login')} />
      </Screen>
    );
  }

  const pick = async (camera: boolean) => {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return showToast('Camera permission is required', 'error');
    const options = { mediaTypes: ['images'] as ImagePicker.MediaType[], allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.8 };
    const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled) setImage(result.assets[0].uri);
  };

  const save = async () => {
    const next: Record<string, string> = {};
    const name = username.trim();
    if (name && (name.length < 3 || name.length > 20)) next.username = 'Use 3 to 20 characters';
    if (phone.trim() && !/^\d{11}$/.test(phone.trim())) next.phone = 'Enter an 11-digit phone number';
    if (fullname.trim() && fullname.trim().length < 2) next.fullname = 'Enter at least 2 characters';
    setErrors(next);
    if (Object.keys(next).length) return;

    const userId = String(user.uid);
    setSaving(true);
    try {
      const renamed = Boolean(name) && name !== user.username;
      if (renamed && (await checkUsernameExists(name))) return setErrors({ username: 'Username is already taken' });
      const updates: Record<string, any> = {};
      if (image && image !== user.image) updates.image = await uploadImage(image);
      if (renamed) updates.username = name;
      if (phone.trim() && phone.trim() !== user.phone) updates.phone = phone.trim();
      if (fullname.trim() && fullname.trim() !== user.fullname) updates.fullname = fullname.trim();
      if (Object.keys(updates).length) {
        const result = await updateUserData(userId, updates);
        if (!result.success) throw new Error(result.error);
        if (updates.username) await claimUsername(updates.username, userId, user.username);
        useUserStore.getState().setUser({ ...user, ...updates });
      }
      showToast('Profile updated');
      goBack();
    } catch {
      showToast('Failed to update your profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Edit profile" back width={520}>
      <Card>
        <View style={styles.photo}>
          <Avatar uri={image} name={username} size={104} />
          <View style={styles.buttons}>
            <Button small variant="soft" icon="image-outline" title="Choose photo" onPress={() => pick(false)} />
            {Platform.OS !== 'web' && <Button small variant="soft" icon="camera-outline" title="Camera" onPress={() => pick(true)} />}
          </View>
          <Txt muted size={13}>{user.email}</Txt>
        </View>
        <Input label="Username" icon="at-outline" value={username} onChangeText={setUsername} autoCapitalize="none" error={errors.username} />
        <Input label="Full name" icon="person-outline" value={fullname} onChangeText={setFullname} error={errors.fullname} />
        <Input label="Phone" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={errors.phone} />
        <Button title="Save changes" busy={saving} onPress={save} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', gap: 10, marginBottom: 18 },
  buttons: { flexDirection: 'row', gap: 8 },
});
