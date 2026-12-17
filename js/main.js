const STORAGE_KEYS = ['contacts', 'contacts_v1'];
const $ = id => document.getElementById(id);

const elements = {
  form: $('contactForm'),
  modal: $('addContactModal'),
  title: $('addContactModalLabel'),
  name: $('fullName'),
  phone: $('phoneNumber'),
  email: $('emailAddress'),
  address: $('address'),
  group: $('group'),
  notes: $('notes'),
  favorite: $('isFavorite'),
  emergency: $('isEmergency'),
  photo: $('photoInput'),
  photoPreview: document.querySelector('.contact-photo-preview'),
  save: $('saveContactBtn'),
  update: $('updateContactBtn'),
  list: $('rowData'),
  favorites: $('favoritesList'),
  emergencyList: $('emergencyList'),
  search: $('searchInput')
};

var contacts = loadContacts();
var editingId = null;
var photoData = '';
var searchTerm = '';
const modal = bootstrap.Modal.getOrCreateInstance(elements.modal);

function makeId() {
  return globalThis.crypto?.randomUUID?.() ||
    `contact-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadContacts() {
  for (const key of STORAGE_KEYS) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(parsed)) return parsed.map(normalizeStoredContact);
    } catch {}
  }
  return [];
}

function normalizeStoredContact(contact) {
  return {
    id: String(contact.id || makeId()),
    name: String(contact.name || ''),
    phone: String(contact.phone || ''),
    email: String(contact.email || ''),
    address: String(contact.address || ''),
    group: String(contact.group || ''),
    notes: String(contact.notes || ''),
    photo: String(contact.photo || ''),
    favorite: Boolean(contact.favorite),
    emergency: Boolean(contact.emergency)
  };
}

function saveContacts() {
  localStorage.setItem(STORAGE_KEYS[0], JSON.stringify(contacts));
  localStorage.removeItem(STORAGE_KEYS[1]);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function normalizePhone(value) {
  return value.trim().replace(/[()\s-]/g, '');
}

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
}

function toast(icon, title) {
  Swal.fire({
    icon, title, timer: 1500, showConfirmButton: false,
    toast: true, position: 'top-end'
  });
}

function validateContact(contact) {
  const errors = {};
  if (contact.name.length < 2 || contact.name.length > 50) {
    errors.name = 'Name must be 2-50 characters.';
  }
  if (!/^\+?\d{10,15}$/.test(contact.phone)) {
    errors.phone = 'Phone must contain 10-15 digits.';
  } else if (contacts.some(item => item.phone === contact.phone && item.id !== editingId)) {
    errors.phone = 'This phone number already exists.';
  }
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) {
    errors.email = 'Please enter a valid email address.';
  } else if (contact.email && contacts.some(item =>
    item.email?.toLowerCase() === contact.email.toLowerCase() && item.id !== editingId)) {
    errors.email = 'This email address already exists.';
  }
  return errors;
}

function clearErrors() {
  elements.form.querySelectorAll('.form-control').forEach(input => {
    input.classList.remove('is-invalid', 'is-valid');
  });
  elements.form.querySelectorAll('.invalid-feedback').forEach(node => node.remove());
}

function showErrors(errors) {
  clearErrors();
  Object.entries(errors).forEach(([field, message]) => {
    const input = { name: elements.name, phone: elements.phone, email: elements.email }[field];
    if (!input) return;
    input.classList.add('is-invalid');
    const feedback = document.createElement('div');
    feedback.className = 'invalid-feedback d-block';
    feedback.textContent = message;
    input.insertAdjacentElement('afterend', feedback);
  });
}

function readForm() {
  return {
    id: editingId || makeId(),
    name: elements.name.value.trim(),
    phone: normalizePhone(elements.phone.value),
    email: elements.email.value.trim(),
    address: elements.address.value.trim(),
    group: elements.group.value,
    notes: elements.notes.value.trim(),
    photo: photoData,
    favorite: elements.favorite.checked,
    emergency: elements.emergency.checked
  };
}

function resetForm() {
  elements.form.reset();
  editingId = null;
  photoData = '';
  clearErrors();
  elements.title.textContent = 'Add New Contact';
  elements.save.classList.remove('d-none');
  elements.update.classList.add('d-none');
  elements.photoPreview.innerHTML = '<i class="fas fa-user"></i>';
}

function openAddModal() {
  resetForm();
  modal.show();
}

function openEditModal(id) {
  const contact = contacts.find(item => item.id === id);
  if (!contact) return;

  resetForm();
  editingId = id;
  photoData = contact.photo || '';
  elements.title.textContent = 'Edit Contact';
  elements.name.value = contact.name;
  elements.phone.value = contact.phone;
  elements.email.value = contact.email;
  elements.address.value = contact.address;
  elements.group.value = contact.group;
  elements.notes.value = contact.notes;
  elements.favorite.checked = contact.favorite;
  elements.emergency.checked = contact.emergency;
  elements.save.classList.add('d-none');
  elements.update.classList.remove('d-none');
  elements.photoPreview.innerHTML = contact.photo
    ? `<img src="${escapeHTML(contact.photo)}" alt="${escapeHTML(contact.name)}">`
    : `<span>${escapeHTML(getInitials(contact.name))}</span>`;
  modal.show();
}

function saveContact() {
  const contact = readForm();
  const errors = validateContact(contact);
  if (Object.keys(errors).length) {
    showErrors(errors);
    return;
  }

  if (editingId) {
    const index = contacts.findIndex(item => item.id === editingId);
    if (index === -1) return;
    contacts[index] = contact;
    toast('success', 'Contact updated successfully');
  } else {
    contacts.push(contact);
    toast('success', 'Contact added successfully');
  }

  saveContacts();
  render();
  modal.hide();
  resetForm();
}

function getVisibleContacts() {
  const term = searchTerm.trim().toLowerCase();
  return contacts
    .filter(contact => {
      if (!term) return true;
      return [contact.name, contact.phone, contact.email, contact.address, contact.group]
        .some(value => String(value || '').toLowerCase().includes(term));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function avatarMarkup(contact, className = '') {
  const badgeClasses = [
    contact.favorite ? 'favorite' : '',
    contact.emergency ? 'emergency' : ''
  ].filter(Boolean).join(' ');
  const content = contact.photo
    ? `<img src="${escapeHTML(contact.photo)}" alt="">`
    : escapeHTML(getInitials(contact.name));
  return `<div class="contact-avatar ${escapeHTML(className)} ${badgeClasses}">${content}</div>`;
}

function renderContacts() {
  const visible = getVisibleContacts();
  $('contactsCount').textContent = visible.length;

  if (!visible.length) {
    elements.list.innerHTML = `
      <div class="col-12">
        <p class="alert alert-light text-center border">No contacts found</p>
      </div>`;
    return;
  }

  elements.list.innerHTML = visible.map(contact => `
    <div class="col-md-6">
      <div class="contact-card">
        <div class="contact-header">
          ${avatarMarkup(contact)}
          <div class="contact-info">
            <h4>${escapeHTML(contact.name)}</h4>
          </div>
        </div>
        <div class="contact-details">
          <div class="contact-detail phone">
            <i class="fas fa-phone"></i>
            <span>${escapeHTML(contact.phone)}</span>
          </div>
          ${contact.email ? `
          <div class="contact-detail email">
            <i class="fas fa-envelope"></i>
            <span>${escapeHTML(contact.email)}</span>
          </div>` : ''}
          ${contact.address ? `
          <div class="contact-detail address">
            <i class="fas fa-map-marker-alt"></i>
            <span>${escapeHTML(contact.address)}</span>
          </div>` : ''}
        </div>
        <div class="contact-tags">
          ${contact.group ? `<span class="tag ${escapeHTML(contact.group)}">${escapeHTML(contact.group)}</span>` : ''}
          ${contact.emergency ? '<span class="tag emergency"><i class="fas fa-heartbeat"></i> Emergency</span>' : ''}
        </div>
        ${contact.notes ? `<small class="d-block text-muted mb-3">${escapeHTML(contact.notes)}</small>` : ''}
        <div class="contact-actions">
          <a class="contact-action call" href="tel:${encodeURIComponent(contact.phone)}" title="Call">
            <i class="fas fa-phone"></i>
          </a>
          ${contact.email ? `
          <a class="contact-action email" href="mailto:${encodeURIComponent(contact.email)}" title="Email">
            <i class="fas fa-envelope"></i>
          </a>` : ''}
          <button type="button" class="contact-action favorite ${contact.favorite ? 'active' : ''}"
                  onclick="toggleFlag(this.dataset.id, 'favorite')" data-id="${escapeHTML(contact.id)}" title="Favorite">
            <i class="${contact.favorite ? 'fas' : 'far'} fa-star"></i>
          </button>
          <button type="button" class="contact-action emergency ${contact.emergency ? 'active' : ''}"
                  onclick="toggleFlag(this.dataset.id, 'emergency')" data-id="${escapeHTML(contact.id)}" title="Emergency">
            <i class="${contact.emergency ? 'fas' : 'far'} fa-heart"></i>
          </button>
          <button type="button" class="contact-action"
                  onclick="openEditModal(this.dataset.id)" data-id="${escapeHTML(contact.id)}" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button type="button" class="contact-action delete"
                  onclick="deleteContact(this.dataset.id)" data-id="${escapeHTML(contact.id)}" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    </div>`).join('');
}

function sidebarCard(contact, type) {
  const avatar = contact.photo
    ? `<img src="${escapeHTML(contact.photo)}" alt="">`
    : escapeHTML(getInitials(contact.name));
  return `
    <div class="sidebar-contact-card">
      <div class="sidebar-contact-avatar">${avatar}</div>
      <div class="sidebar-contact-info">
        <h5>${escapeHTML(contact.name)}</h5>
        <p>${escapeHTML(contact.phone)}</p>
      </div>
      <a class="sidebar-call-btn ${type}-call" href="tel:${encodeURIComponent(contact.phone)}" title="Call">
        <i class="fas fa-phone"></i>
      </a>
    </div>`;
}

function renderSidebar() {
  const favorites = contacts.filter(contact => contact.favorite);
  const emergency = contacts.filter(contact => contact.emergency);

  elements.favorites.innerHTML = favorites.length
    ? favorites.map(contact => sidebarCard(contact, 'favorites')).join('')
    : '<p class="empty-state">No favorite contacts</p>';
  elements.emergencyList.innerHTML = emergency.length
    ? emergency.map(contact => sidebarCard(contact, 'emergency')).join('')
    : '<p class="empty-state">No emergency contacts</p>';
}

function render() {
  $('totalContacts').textContent = contacts.length;
  $('favoritesCount').textContent = contacts.filter(contact => contact.favorite).length;
  $('emergencyCount').textContent = contacts.filter(contact => contact.emergency).length;
  renderContacts();
  renderSidebar();
}

async function deleteContact(id) {
  const contact = contacts.find(item => item.id === id);
  if (!contact) return;

  const result = await Swal.fire({
    title: 'Are you sure?',
    text: `Do you really want to delete "${contact.name}"?`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    confirmButtonText: 'Yes, delete it',
    cancelButtonText: 'Cancel'
  });
  if (!result.isConfirmed) return;

  contacts = contacts.filter(item => item.id !== id);
  saveContacts();
  render();
  toast('success', 'Contact deleted');
}

function toggleFlag(id, flag) {
  const contact = contacts.find(item => item.id === id);
  if (!contact) return;
  contact[flag] = !contact[flag];
  saveContacts();
  render();
  toast('info', contact[flag]
    ? `Added ${flag === 'favorite' ? 'to favorites' : 'to emergency contacts'}`
    : `Removed ${flag === 'favorite' ? 'from favorites' : 'from emergency contacts'}`);
}

elements.form.addEventListener('submit', event => {
  event.preventDefault();
  saveContact();
});

elements.search.addEventListener('input', event => {
  searchTerm = event.target.value;
  renderContacts();
});

elements.photo.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast('error', 'Photo must be smaller than 2 MB');
    event.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    photoData = String(reader.result);
    elements.photoPreview.innerHTML = `<img src="${escapeHTML(photoData)}" alt="Contact photo">`;
  };
  reader.readAsDataURL(file);
});

elements.modal.addEventListener('hidden.bs.modal', resetForm);

elements.list.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'edit') openEditModal(id);
  if (action === 'delete') deleteContact(id);
  if (action === 'favorite') toggleFlag(id, 'favorite');
  if (action === 'emergency') toggleFlag(id, 'emergency');
});

render();