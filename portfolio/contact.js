const form = document.querySelector('#contact-form');
const nameInput = document.querySelector('#contact-name');
const emailInput = document.querySelector('#contact-reply');
const messageInput = document.querySelector('#contact-message');
const contactStatus = document.querySelector('#contact-status');
const email = document.querySelector('#contact-email');
const copyStatus = document.querySelector('#copy-status');

for (const input of [nameInput, messageInput]) {
  input.addEventListener('input', () => input.setCustomValidity(''));
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const replyEmail = emailInput.value.trim();
  const message = messageInput.value.trim();
  nameInput.setCustomValidity(name ? '' : '이름을 입력해 주세요.');
  messageInput.setCustomValidity(message ? '' : '메시지를 입력해 주세요.');
  if (!form.reportValidity()) return;

  const subject = encodeURIComponent('포트폴리오 문의');
  const body = [`이름: ${name}`, `회신 이메일: ${replyEmail}`, '', message.replace(/\r\n?|\n/g, '\r\n')].join('\r\n');
  contactStatus.textContent = '메일 앱에서 작성 화면이 열리면 내용을 확인하고 보내 주세요. 앱이 열리지 않으면 주소를 복사해 주세요.';
  window.location.href = `${email.href}?subject=${subject}&body=${encodeURIComponent(body)}`;
});

document.querySelector('#copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email.textContent.trim());
    copyStatus.textContent = '이메일 주소를 복사했습니다.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(email);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = '자동으로 복사할 수 없습니다. 선택한 주소를 직접 복사해 주세요.';
  }
});
