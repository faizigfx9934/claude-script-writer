import axios from 'axios';

const TRELLO_API_URL = 'https://api.trello.com/1';

export class TrelloAPI {
  constructor(apiKey, apiToken, boardId) {
    this.apiKey = apiKey;
    this.apiToken = apiToken;
    this.boardId = boardId;
  }

  async getBoard() {
    try {
      const response = await axios.get(`${TRELLO_API_URL}/boards/${this.boardId}`, {
        params: { key: this.apiKey, token: this.apiToken }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching board:', error.message);
      throw error;
    }
  }

  async getLists() {
    try {
      const response = await axios.get(`${TRELLO_API_URL}/boards/${this.boardId}/lists`, {
        params: { key: this.apiKey, token: this.apiToken }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching lists:', error.message);
      throw error;
    }
  }

  async getListIdByName(listName) {
    const lists = await this.getLists();
    const list = lists.find(l => l.name === listName);
    if (!list) throw new Error(`List "${listName}" not found`);
    return list.id;
  }

  async getCardsInList(listId) {
    try {
      const response = await axios.get(`${TRELLO_API_URL}/lists/${listId}/cards`, {
        params: { key: this.apiKey, token: this.apiToken }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching cards:', error.message);
      throw error;
    }
  }

  async getCardDetails(cardId) {
    try {
      const response = await axios.get(`${TRELLO_API_URL}/cards/${cardId}`, {
        params: { key: this.apiKey, token: this.apiToken }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching card details:', error.message);
      throw error;
    }
  }

  async moveCard(cardId, listId) {
    try {
      const response = await axios.put(`${TRELLO_API_URL}/cards/${cardId}`, {
        idList: listId,
        key: this.apiKey,
        token: this.apiToken
      });
      return response.data;
    } catch (error) {
      console.error('Error moving card:', error.message);
      throw error;
    }
  }

  async updateCardDescription(cardId, description) {
    try {
      const response = await axios.put(`${TRELLO_API_URL}/cards/${cardId}`, {
        desc: description,
        key: this.apiKey,
        token: this.apiToken
      });
      return response.data;
    } catch (error) {
      console.error('Error updating card description:', error.message);
      throw error;
    }
  }

  async addCommentToCard(cardId, comment) {
    try {
      const response = await axios.post(`${TRELLO_API_URL}/cards/${cardId}/actions/comments`,
        { text: comment },
        { params: { key: this.apiKey, token: this.apiToken } }
      );
      return response.data;
    } catch (error) {
      console.error('Error adding comment:', error.message);
      throw error;
    }
  }

  async archiveCard(cardId) {
    try {
      const response = await axios.put(`${TRELLO_API_URL}/cards/${cardId}`, {
        closed: true,
        key: this.apiKey,
        token: this.apiToken
      });
      return response.data;
    } catch (error) {
      console.error('Error archiving card:', error.message);
      throw error;
    }
  }

  async getTopicFromList(listName) {
    const listId = await this.getListIdByName(listName);
    const cards = await this.getCardsInList(listId);

    if (cards.length === 0) {
      console.log(`No cards found in "${listName}"`);
      return null;
    }

    return cards[0];
  }
}

export default TrelloAPI;
