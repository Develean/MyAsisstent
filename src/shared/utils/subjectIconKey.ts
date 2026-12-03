export type SubjectIconKey =
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'english'
  | 'indonesian'
  | 'history'
  | 'art'
  | 'tech'
  | 'sport'
  | 'book';

export function resolveSubjectIconKey(name?: string): SubjectIconKey {
  const n = (name || '').toLowerCase();
  if (
    n.includes('mate') ||
    n.includes('mtk') ||
    n.includes('kalkul') ||
    n.includes('ekon') ||
    n.includes('akun')
  ) {
    return 'math';
  }
  if (n.includes('fisi') || n.includes('ipa') || n.includes('sains')) {
    return 'physics';
  }
  if (n.includes('kimi')) {
    return 'chemistry';
  }
  if (n.includes('bio') || n.includes('geo')) {
    return 'biology';
  }
  if (n.includes('sej') || n.includes('ppkn') || n.includes('pkn') || n.includes('sosio') || n.includes('ips')) {
    return 'history';
  }
  if (n.includes('ingg') || n.includes('english') || n.includes('arab') || n.includes('jepang')) {
    return 'english';
  }
  if (n.includes('indo') || n.includes('bahasa') || n.includes('sastra')) {
    return 'indonesian';
  }
  if (n.includes('seni') || n.includes('musik') || n.includes('desain') || n.includes('prakarya')) {
    return 'art';
  }
  if (n.includes('tik') || n.includes('komp') || n.includes('infor') || n.includes('koding')) {
    return 'tech';
  }
  if (n.includes('pjok') || n.includes('olahraga') || n.includes('penjas')) {
    return 'sport';
  }
  return 'book';
}
