import { HelplineList } from '@/components/helpline-list';
import { Notice, Screen, Title, TopBar } from '@/components/ui';

export default function Helplines() {
  return (
    <Screen>
      <TopBar backTo="/" />
      <Title sub="Free and confidential. You can call any of these, anytime they're open.">
        Mental health helplines
      </Title>
      <Notice>If you or someone else is in immediate danger, call 112.</Notice>
      <HelplineList />
    </Screen>
  );
}
