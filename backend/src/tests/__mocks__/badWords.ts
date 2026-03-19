class Filter {
  isProfane(text: string): boolean {
    const blocked = ['fuck', 'shit', 'ass', 'damn']
    return blocked.some(w => text.toLowerCase().includes(w))
  }
}

export default Filter
